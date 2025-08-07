const express = require('express');
const { CampaignAssignment, Campaign, Click, Sale } = require('../models');
const { Op } = require('sequelize');

const router = express.Router();

// Track click
router.get('/click/:code', async (req, res) => {
  try {
    const { code } = req.params;

    // Find assignment
    const assignment = await CampaignAssignment.findOne({
      where: {
        uniqueCode: code,
        isActive: true
      },
      include: [{
        model: Campaign,
        as: 'campaign',
        where: {
          status: 'active'
        }
      }]
    });

    if (!assignment || !assignment.campaign) {
      return res.status(404).send('Link not found or campaign inactive');
    }

    const campaign = assignment.campaign;

    // Check if tracking clicks
    if (campaign.trackingType !== 'click' && campaign.trackingType !== 'both') {
      return res.redirect(campaign.targetUrl);
    }

    // Get request details
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('user-agent');
    const referrer = req.get('referrer') || null;

    // Check for duplicate click (same IP within 24 hours)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentClick = await Click.findOne({
      where: {
        assignmentId: assignment.id,
        ipAddress,
        clickedAt: {
          [Op.gte]: twentyFourHoursAgo
        }
      }
    });

    if (!recentClick) {
      // Create click record
      await Click.create({
        assignmentId: assignment.id,
        ipAddress,
        userAgent,
        referrer
      });

      // Update counters
      await assignment.increment('clicks');
      await campaign.increment('totalClicks');

      // Update earnings if pay per click
      if (campaign.paymentModel === 'per_click' || campaign.paymentModel === 'both') {
        const clickEarnings = parseFloat(campaign.pricePerClick);
        await assignment.increment('earnings', { by: clickEarnings });
        await campaign.increment('spentAmount', { by: clickEarnings });
      }
    }

    // Redirect to target URL
    res.redirect(campaign.targetUrl);
  } catch (error) {
    console.error('Click tracking error:', error);
    res.status(500).send('Tracking error');
  }
});

// Track sale (webhook from merchant)
router.post('/sale', async (req, res) => {
  try {
    const { orderId, amount, email, code, timestamp } = req.body;

    if (!orderId || !code) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Find assignment
    const assignment = await CampaignAssignment.findOne({
      where: {
        uniqueCode: code,
        isActive: true
      },
      include: [{
        model: Campaign,
        as: 'campaign',
        where: {
          status: 'active'
        }
      }]
    });

    if (!assignment || !assignment.campaign) {
      return res.status(404).json({ message: 'Invalid tracking code' });
    }

    const campaign = assignment.campaign;

    // Check if tracking sales
    if (campaign.trackingType !== 'sale' && campaign.trackingType !== 'both') {
      return res.status(400).json({ message: 'Campaign does not track sales' });
    }

    // Check for duplicate sale
    const existingSale = await Sale.findOne({
      where: { orderId }
    });

    if (existingSale) {
      return res.status(409).json({ message: 'Sale already recorded' });
    }

    // Find recent click to calculate conversion time
    const recentClick = await Click.findOne({
      where: {
        assignmentId: assignment.id
      },
      order: [['clickedAt', 'DESC']]
    });

    let conversionTime = null;
    if (recentClick && timestamp) {
      const saleTime = new Date(timestamp);
      const clickTime = new Date(recentClick.clickedAt);
      conversionTime = Math.floor((saleTime - clickTime) / 1000); // seconds
    }

    // Create sale record
    const sale = await Sale.create({
      assignmentId: assignment.id,
      orderId,
      saleAmount: amount,
      customerEmail: email,
      ipAddress: req.ip,
      conversionTime,
      status: 'pending'
    });

    // Update counters
    await assignment.increment('sales');
    await campaign.increment('totalSales');

    // Update earnings if pay per sale
    if (campaign.paymentModel === 'per_sale' || campaign.paymentModel === 'both') {
      const saleEarnings = parseFloat(campaign.pricePerSale);
      await assignment.increment('earnings', { by: saleEarnings });
      await campaign.increment('spentAmount', { by: saleEarnings });
    }

    res.json({
      message: 'Sale tracked successfully',
      saleId: sale.id
    });
  } catch (error) {
    console.error('Sale tracking error:', error);
    res.status(500).json({ message: 'Failed to track sale' });
  }
});

// Confirm sale
router.post('/sale/:id/confirm', async (req, res) => {
  try {
    const sale = await Sale.findByPk(req.params.id);

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    if (sale.status !== 'pending') {
      return res.status(400).json({ message: 'Sale already processed' });
    }

    await sale.update({
      status: 'confirmed',
      confirmedAt: new Date()
    });

    res.json({
      message: 'Sale confirmed',
      sale
    });
  } catch (error) {
    console.error('Confirm sale error:', error);
    res.status(500).json({ message: 'Failed to confirm sale' });
  }
});

module.exports = router;