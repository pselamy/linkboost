const express = require('express');
const paypal = require('paypal-rest-sdk');
const { body, validationResult } = require('express-validator');
const { authenticate, authorize } = require('../middleware/auth');
const { User, Transaction, Campaign } = require('../models');
const db = require('../models');

const router = express.Router();

// Configure PayPal
paypal.configure({
  mode: process.env.PAYPAL_MODE || 'sandbox',
  client_id: process.env.PAYPAL_CLIENT_ID,
  client_secret: process.env.PAYPAL_CLIENT_SECRET
});

// Add funds (customers only)
router.post('/add-funds', [
  authenticate,
  authorize('customer'),
  body('amount').isFloat({ min: 10 }).withMessage('Minimum deposit is $10')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { amount } = req.body;

    // Create PayPal payment
    const create_payment_json = {
      intent: 'sale',
      payer: {
        payment_method: 'paypal'
      },
      redirect_urls: {
        return_url: `${process.env.FRONTEND_URL}/payments/success`,
        cancel_url: `${process.env.FRONTEND_URL}/payments/cancel`
      },
      transactions: [{
        item_list: {
          items: [{
            name: 'LinkBoost Wallet Credit',
            sku: 'wallet_credit',
            price: amount.toFixed(2),
            currency: 'USD',
            quantity: 1
          }]
        },
        amount: {
          currency: 'USD',
          total: amount.toFixed(2)
        },
        description: 'Add funds to LinkBoost wallet'
      }]
    };

    paypal.payment.create(create_payment_json, async (error, payment) => {
      if (error) {
        console.error('PayPal error:', error);
        return res.status(500).json({ message: 'Payment creation failed' });
      }

      // Store transaction as pending
      const transaction = await Transaction.create({
        userId: req.user.id,
        type: 'payment',
        amount: amount,
        balanceBefore: req.user.walletBalance,
        balanceAfter: req.user.walletBalance, // Will update after confirmation
        status: 'pending',
        paymentMethod: 'paypal',
        paymentReference: payment.id,
        metadata: { paypalPayment: payment }
      });

      // Find approval URL
      const approvalUrl = payment.links.find(link => link.rel === 'approval_url');

      res.json({
        message: 'Payment created',
        transactionId: transaction.id,
        paymentId: payment.id,
        approvalUrl: approvalUrl.href
      });
    });
  } catch (error) {
    console.error('Add funds error:', error);
    res.status(500).json({ message: 'Failed to create payment' });
  }
});

// Execute PayPal payment
router.post('/execute', [
  authenticate,
  body('paymentId').notEmpty().withMessage('Payment ID is required'),
  body('payerId').notEmpty().withMessage('Payer ID is required')
], async (req, res) => {
  const t = await db.sequelize.transaction();

  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { paymentId, payerId } = req.body;

    // Find pending transaction
    const transaction = await Transaction.findOne({
      where: {
        paymentReference: paymentId,
        userId: req.user.id,
        status: 'pending'
      }
    });

    if (!transaction) {
      await t.rollback();
      return res.status(404).json({ message: 'Transaction not found' });
    }

    const execute_payment_json = {
      payer_id: payerId
    };

    paypal.payment.execute(paymentId, execute_payment_json, async (error, payment) => {
      if (error) {
        console.error('PayPal execution error:', error);
        await transaction.update({ status: 'failed' }, { transaction: t });
        await t.rollback();
        return res.status(500).json({ message: 'Payment execution failed' });
      }

      // Update user balance
      const user = await User.findByPk(req.user.id, { transaction: t });
      const newBalance = parseFloat(user.walletBalance) + parseFloat(transaction.amount);
      
      await user.update({ walletBalance: newBalance }, { transaction: t });

      // Update transaction
      await transaction.update({
        status: 'completed',
        balanceAfter: newBalance,
        metadata: { ...transaction.metadata, executedPayment: payment }
      }, { transaction: t });

      await t.commit();

      res.json({
        message: 'Payment successful',
        transaction: transaction,
        newBalance: newBalance
      });
    });
  } catch (error) {
    await t.rollback();
    console.error('Execute payment error:', error);
    res.status(500).json({ message: 'Failed to execute payment' });
  }
});

// Request payout (workers only)
router.post('/payout', [
  authenticate,
  authorize('worker'),
  body('amount').isFloat({ min: 10 }).withMessage('Minimum payout is $10'),
  body('paypalEmail').isEmail().withMessage('Valid PayPal email is required')
], async (req, res) => {
  const t = await db.sequelize.transaction();

  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { amount, paypalEmail } = req.body;

    // Check balance
    const user = await User.findByPk(req.user.id, { transaction: t });
    if (parseFloat(user.walletBalance) < amount) {
      await t.rollback();
      return res.status(400).json({ message: 'Insufficient balance' });
    }

    // Create payout batch
    const sender_batch_id = Math.random().toString(36).substring(9);
    
    const create_payout_json = {
      sender_batch_header: {
        sender_batch_id: sender_batch_id,
        email_subject: 'You have a payment from LinkBoost'
      },
      items: [{
        recipient_type: 'EMAIL',
        amount: {
          value: amount.toFixed(2),
          currency: 'USD'
        },
        receiver: paypalEmail,
        note: 'LinkBoost earnings payout',
        sender_item_id: `payout_${req.user.id}_${Date.now()}`
      }]
    };

    paypal.payout.create(create_payout_json, async (error, payout) => {
      if (error) {
        console.error('PayPal payout error:', error);
        await t.rollback();
        return res.status(500).json({ message: 'Payout creation failed' });
      }

      // Update user balance
      const newBalance = parseFloat(user.walletBalance) - amount;
      await user.update({ walletBalance: newBalance }, { transaction: t });

      // Create transaction record
      const transaction = await Transaction.create({
        userId: req.user.id,
        type: 'payout',
        amount: amount,
        balanceBefore: user.walletBalance,
        balanceAfter: newBalance,
        status: 'completed',
        paymentMethod: 'paypal',
        paymentReference: payout.batch_header.payout_batch_id,
        metadata: { 
          paypalEmail,
          payoutBatch: payout 
        }
      }, { transaction: t });

      await t.commit();

      res.json({
        message: 'Payout requested successfully',
        transaction: transaction,
        newBalance: newBalance
      });
    });
  } catch (error) {
    await t.rollback();
    console.error('Payout error:', error);
    res.status(500).json({ message: 'Failed to process payout' });
  }
});

// Fund campaign (customers only)
router.post('/fund-campaign/:id', [
  authenticate,
  authorize('customer'),
  body('amount').isFloat({ min: 10 }).withMessage('Minimum funding is $10')
], async (req, res) => {
  const t = await db.sequelize.transaction();

  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { amount } = req.body;

    // Find campaign
    const campaign = await Campaign.findOne({
      where: {
        id: req.params.id,
        customerId: req.user.id
      },
      transaction: t
    });

    if (!campaign) {
      await t.rollback();
      return res.status(404).json({ message: 'Campaign not found' });
    }

    // Check balance
    const user = await User.findByPk(req.user.id, { transaction: t });
    if (parseFloat(user.walletBalance) < amount) {
      await t.rollback();
      return res.status(400).json({ message: 'Insufficient balance' });
    }

    // Update balances
    const newUserBalance = parseFloat(user.walletBalance) - amount;
    const newCampaignBudget = parseFloat(campaign.budget) + amount;

    await user.update({ walletBalance: newUserBalance }, { transaction: t });
    await campaign.update({ budget: newCampaignBudget }, { transaction: t });

    // Create transaction record
    const transaction = await Transaction.create({
      userId: req.user.id,
      type: 'debit',
      amount: amount,
      balanceBefore: user.walletBalance,
      balanceAfter: newUserBalance,
      status: 'completed',
      description: `Funded campaign: ${campaign.title}`,
      metadata: { campaignId: campaign.id }
    }, { transaction: t });

    await t.commit();

    res.json({
      message: 'Campaign funded successfully',
      transaction: transaction,
      newBalance: newUserBalance,
      campaignBudget: newCampaignBudget
    });
  } catch (error) {
    await t.rollback();
    console.error('Fund campaign error:', error);
    res.status(500).json({ message: 'Failed to fund campaign' });
  }
});

module.exports = router;