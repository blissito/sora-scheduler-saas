import express from 'express';
import Stripe from 'stripe';
import { authenticate } from '../middleware/auth.js';
import CreditPackage from '../models/CreditPackage.js';
import { stripeService } from '../services/stripe.service.js';

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Get available credit packages
router.get('/packages', async (req, res, next) => {
  try {
    const packages = await CreditPackage.find({ active: true }).sort({ order: 1 });

    res.json({
      success: true,
      data: { packages }
    });
  } catch (error) {
    next(error);
  }
});

// Create checkout session for credit package
router.post('/checkout', authenticate, async (req, res, next) => {
  try {
    const { packageId } = req.body;

    if (!packageId) {
      return res.status(400).json({ success: false, error: 'Package ID required' });
    }

    const checkout = await stripeService.createCheckout(req.userId, packageId);

    res.json({
      success: true,
      data: checkout
    });
  } catch (error) {
    next(error);
  }
});

// Stripe webhook handler
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res, next) => {
  try {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      console.error('⚠️  Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    await stripeService.handleWebhook(event);

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    next(error);
  }
});

export default router;
