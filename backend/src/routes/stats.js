const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { Campaign, CampaignAssignment, Click, Sale } = require('../models');
const { Op } = require('sequelize');
const db = require('../models');

const router = express.Router();

// Get campaign stats for customer
router.get('/campaign/:id', authenticate, authorize('customer'), async (req, res) => {
  try {
    const campaign = await Campaign.findOne({
      where: {
        id: req.params.id,
        customerId: req.user.id
      }
    });

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    // Get time-based stats
    const { startDate, endDate } = req.query;
    const dateFilter = {};
    
    if (startDate) {
      dateFilter.createdAt = { [Op.gte]: new Date(startDate) };
    }
    if (endDate) {
      dateFilter.createdAt = { ...dateFilter.createdAt, [Op.lte]: new Date(endDate) };
    }

    // Get daily stats
    const dailyStats = await db.sequelize.query(`
      SELECT 
        DATE(clicks.clicked_at) as date,
        COUNT(DISTINCT clicks.id) as clicks,
        COUNT(DISTINCT sales.id) as sales,
        SUM(CASE 
          WHEN campaigns.payment_model IN ('per_click', 'both') 
          THEN campaigns.price_per_click 
          ELSE 0 
        END) as click_cost,
        SUM(CASE 
          WHEN campaigns.payment_model IN ('per_sale', 'both') 
          THEN campaigns.price_per_sale 
          ELSE 0 
        END) as sale_cost
      FROM campaign_assignments
      LEFT JOIN clicks ON clicks.assignment_id = campaign_assignments.id
      LEFT JOIN sales ON sales.assignment_id = campaign_assignments.id
      LEFT JOIN campaigns ON campaigns.id = campaign_assignments.campaign_id
      WHERE campaign_assignments.campaign_id = :campaignId
        ${startDate ? 'AND clicks.clicked_at >= :startDate' : ''}
        ${endDate ? 'AND clicks.clicked_at <= :endDate' : ''}
      GROUP BY DATE(clicks.clicked_at)
      ORDER BY date DESC
    `, {
      replacements: {
        campaignId: campaign.id,
        ...(startDate && { startDate }),
        ...(endDate && { endDate })
      },
      type: db.sequelize.QueryTypes.SELECT
    });

    // Get top performers
    const topPerformers = await CampaignAssignment.findAll({
      where: { campaignId: campaign.id },
      attributes: [
        'id',
        'workerId',
        'clicks',
        'sales',
        'earnings'
      ],
      include: [{
        model: db.User,
        as: 'worker',
        attributes: ['id', 'name', 'email']
      }],
      order: [['earnings', 'DESC']],
      limit: 10
    });

    res.json({
      campaign: {
        id: campaign.id,
        title: campaign.title,
        totalClicks: campaign.totalClicks,
        totalSales: campaign.totalSales,
        spentAmount: campaign.spentAmount,
        budget: campaign.budget,
        remainingBudget: campaign.budget - campaign.spentAmount
      },
      dailyStats,
      topPerformers
    });
  } catch (error) {
    console.error('Get campaign stats error:', error);
    res.status(500).json({ message: 'Failed to fetch campaign stats' });
  }
});

// Get worker stats
router.get('/worker/:assignmentId', authenticate, authorize('worker'), async (req, res) => {
  try {
    const assignment = await CampaignAssignment.findOne({
      where: {
        id: req.params.assignmentId,
        workerId: req.user.id
      },
      include: [{
        model: Campaign,
        as: 'campaign',
        attributes: ['id', 'title', 'pricePerClick', 'pricePerSale', 'paymentModel']
      }]
    });

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Get hourly stats for last 24 hours
    const hourlyStats = await db.sequelize.query(`
      SELECT 
        DATE_TRUNC('hour', clicks.clicked_at) as hour,
        COUNT(DISTINCT clicks.id) as clicks,
        COUNT(DISTINCT sales.id) as sales
      FROM campaign_assignments
      LEFT JOIN clicks ON clicks.assignment_id = campaign_assignments.id
      LEFT JOIN sales ON sales.assignment_id = campaign_assignments.id
      WHERE campaign_assignments.id = :assignmentId
        AND clicks.clicked_at >= NOW() - INTERVAL '24 hours'
      GROUP BY hour
      ORDER BY hour DESC
    `, {
      replacements: { assignmentId: assignment.id },
      type: db.sequelize.QueryTypes.SELECT
    });

    // Get referrer stats
    const referrerStats = await Click.findAll({
      where: { assignmentId: assignment.id },
      attributes: [
        'referrer',
        [db.sequelize.fn('COUNT', db.sequelize.col('id')), 'count']
      ],
      group: ['referrer'],
      order: [[db.sequelize.literal('count'), 'DESC']],
      limit: 10
    });

    res.json({
      assignment: {
        id: assignment.id,
        campaign: assignment.campaign,
        clicks: assignment.clicks,
        sales: assignment.sales,
        earnings: assignment.earnings,
        shareLink: `${process.env.BASE_URL}/link/${assignment.uniqueCode}`
      },
      hourlyStats,
      referrerStats
    });
  } catch (error) {
    console.error('Get worker stats error:', error);
    res.status(500).json({ message: 'Failed to fetch worker stats' });
  }
});

// Get dashboard overview
router.get('/dashboard', authenticate, async (req, res) => {
  try {
    if (req.user.role === 'customer') {
      // Customer dashboard stats
      const [campaigns, totalSpent, activeCampaigns] = await Promise.all([
        Campaign.count({ where: { customerId: req.user.id } }),
        Campaign.sum('spentAmount', { where: { customerId: req.user.id } }) || 0,
        Campaign.count({ 
          where: { 
            customerId: req.user.id,
            status: 'active'
          } 
        })
      ]);

      const recentActivity = await Campaign.findAll({
        where: { customerId: req.user.id },
        attributes: ['id', 'title', 'totalClicks', 'totalSales', 'updatedAt'],
        order: [['updatedAt', 'DESC']],
        limit: 5
      });

      res.json({
        overview: {
          totalCampaigns: campaigns,
          activeCampaigns,
          totalSpent,
          walletBalance: req.user.walletBalance
        },
        recentActivity
      });
    } else if (req.user.role === 'worker') {
      // Worker dashboard stats
      const [assignments, totalEarnings, activeAssignments] = await Promise.all([
        CampaignAssignment.count({ where: { workerId: req.user.id } }),
        CampaignAssignment.sum('earnings', { where: { workerId: req.user.id } }) || 0,
        CampaignAssignment.count({ 
          where: { 
            workerId: req.user.id,
            isActive: true
          } 
        })
      ]);

      const recentEarnings = await CampaignAssignment.findAll({
        where: { 
          workerId: req.user.id,
          earnings: { [Op.gt]: 0 }
        },
        include: [{
          model: Campaign,
          as: 'campaign',
          attributes: ['id', 'title']
        }],
        attributes: ['id', 'earnings', 'clicks', 'sales', 'updatedAt'],
        order: [['updatedAt', 'DESC']],
        limit: 5
      });

      res.json({
        overview: {
          totalAssignments: assignments,
          activeAssignments,
          totalEarnings,
          walletBalance: req.user.walletBalance
        },
        recentEarnings
      });
    }
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ message: 'Failed to fetch dashboard stats' });
  }
});

module.exports = router;