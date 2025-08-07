const express = require('express');
const { body, validationResult } = require('express-validator');
const { nanoid } = require('nanoid');
const { Campaign, CampaignAssignment, User, Click, Sale } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { Op } = require('sequelize');

const router = express.Router();

// Get all campaigns (different views for customers and workers)
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let where = {};
    
    if (req.user.role === 'customer') {
      where.customerId = req.user.id;
    } else if (req.user.role === 'worker') {
      where.status = 'active';
    }

    if (status) {
      where.status = status;
    }

    const { count, rows: campaigns } = await Campaign.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'name', 'email']
        }
      ],
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['createdAt', 'DESC']]
    });

    res.json({
      campaigns,
      pagination: {
        total: count,
        page: parseInt(page),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get campaigns error:', error);
    res.status(500).json({ message: 'Failed to fetch campaigns' });
  }
});

// Get single campaign
router.get('/:id', authenticate, async (req, res) => {
  try {
    const campaign = await Campaign.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'customer',
          attributes: ['id', 'name', 'email']
        }
      ]
    });

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    // Check access
    if (req.user.role === 'customer' && campaign.customerId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ campaign });
  } catch (error) {
    console.error('Get campaign error:', error);
    res.status(500).json({ message: 'Failed to fetch campaign' });
  }
});

// Create campaign (customers only)
router.post('/', [
  authenticate,
  authorize('customer'),
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('targetUrl').isURL().withMessage('Valid URL is required'),
  body('trackingType').isIn(['click', 'sale', 'both']).withMessage('Invalid tracking type'),
  body('paymentModel').isIn(['per_click', 'per_sale', 'both']).withMessage('Invalid payment model'),
  body('pricePerClick').optional().isFloat({ min: 0 }).withMessage('Price per click must be positive'),
  body('pricePerSale').optional().isFloat({ min: 0 }).withMessage('Price per sale must be positive'),
  body('budget').isFloat({ min: 0 }).withMessage('Budget must be positive')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const campaign = await Campaign.create({
      ...req.body,
      customerId: req.user.id,
      status: 'draft'
    });

    res.status(201).json({
      message: 'Campaign created successfully',
      campaign
    });
  } catch (error) {
    console.error('Create campaign error:', error);
    res.status(500).json({ message: 'Failed to create campaign' });
  }
});

// Update campaign
router.put('/:id', [
  authenticate,
  authorize('customer'),
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
  body('targetUrl').optional().isURL().withMessage('Valid URL is required'),
  body('status').optional().isIn(['active', 'paused', 'completed', 'draft']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const campaign = await Campaign.findOne({
      where: {
        id: req.params.id,
        customerId: req.user.id
      }
    });

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found' });
    }

    await campaign.update(req.body);

    res.json({
      message: 'Campaign updated successfully',
      campaign
    });
  } catch (error) {
    console.error('Update campaign error:', error);
    res.status(500).json({ message: 'Failed to update campaign' });
  }
});

// Get campaign assignments for worker
router.get('/assignments/mine', authenticate, authorize('worker'), async (req, res) => {
  try {
    const assignments = await CampaignAssignment.findAll({
      where: {
        workerId: req.user.id,
        isActive: true
      },
      include: [
        {
          model: Campaign,
          as: 'campaign',
          where: {
            status: 'active'
          }
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json({ assignments });
  } catch (error) {
    console.error('Get assignments error:', error);
    res.status(500).json({ message: 'Failed to fetch assignments' });
  }
});

// Join campaign (workers only)
router.post('/:id/join', authenticate, authorize('worker'), async (req, res) => {
  try {
    const campaign = await Campaign.findOne({
      where: {
        id: req.params.id,
        status: 'active'
      }
    });

    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found or not active' });
    }

    // Check if already assigned
    const existingAssignment = await CampaignAssignment.findOne({
      where: {
        campaignId: campaign.id,
        workerId: req.user.id
      }
    });

    if (existingAssignment) {
      return res.status(409).json({ 
        message: 'Already joined this campaign',
        assignment: existingAssignment
      });
    }

    // Create assignment with unique code
    const assignment = await CampaignAssignment.create({
      campaignId: campaign.id,
      workerId: req.user.id,
      uniqueCode: nanoid(10)
    });

    res.status(201).json({
      message: 'Successfully joined campaign',
      assignment,
      shareLink: `${process.env.BASE_URL}/link/${assignment.uniqueCode}`
    });
  } catch (error) {
    console.error('Join campaign error:', error);
    res.status(500).json({ message: 'Failed to join campaign' });
  }
});

module.exports = router;