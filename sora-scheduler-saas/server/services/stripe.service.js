import Stripe from 'stripe';
import CreditPackage from '../models/CreditPackage.js';
import Purchase from '../models/Purchase.js';
import { quotaService } from './quota.service.js';
import { AppError } from '../middleware/errorHandler.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export const stripeService = {
  /**
   * Create Stripe checkout session for credit purchase
   */
  async createCheckout(userId, packageId) {
    // Get package details
    const pkg = await CreditPackage.findById(packageId);

    if (!pkg || !pkg.active) {
      throw new AppError('Package not found or inactive', 404);
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: [{
        price: pkg.stripePriceId,
        quantity: 1,
      }],
      success_url: `${process.env.CLIENT_URL}/billing?success=true`,
      cancel_url: `${process.env.CLIENT_URL}/billing?canceled=true`,
      metadata: {
        userId: userId.toString(),
        packageId: packageId.toString(),
        credits: pkg.credits.toString(),
        type: 'credits'
      },
    });

    return {
      url: session.url,
      sessionId: session.id
    };
  },

  /**
   * Handle Stripe webhook events
   */
  async handleWebhook(event) {
    switch (event.type) {
      case 'checkout.session.completed':
        await this._handleCheckoutCompleted(event.data.object);
        break;

      case 'payment_intent.succeeded':
        await this._handlePaymentSucceeded(event.data.object);
        break;

      case 'payment_intent.payment_failed':
        await this._handlePaymentFailed(event.data.object);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  },

  /**
   * Handle checkout session completed
   */
  async _handleCheckoutCompleted(session) {
    const { userId, packageId, credits, type } = session.metadata;

    if (type !== 'credits') {
      return; // Handle storage separately if needed
    }

    // Create purchase record
    const purchase = await Purchase.create({
      userId,
      type: 'credits',
      credits: parseInt(credits),
      amount: session.amount_total / 100, // Convert from cents
      stripePaymentId: session.payment_intent,
      status: 'completed'
    });

    // Add credits to user balance
    await quotaService.addCredits(
      userId,
      parseInt(credits),
      'purchase'
    );

    console.log(`✅ Credits added: ${credits} credits for user ${userId}`);
  },

  /**
   * Handle payment succeeded
   */
  async _handlePaymentSucceeded(paymentIntent) {
    // Update purchase status if exists
    await Purchase.findOneAndUpdate(
      { stripePaymentId: paymentIntent.id },
      { status: 'completed' }
    );
  },

  /**
   * Handle payment failed
   */
  async _handlePaymentFailed(paymentIntent) {
    // Update purchase status
    await Purchase.findOneAndUpdate(
      { stripePaymentId: paymentIntent.id },
      { status: 'failed' }
    );

    console.log(`❌ Payment failed: ${paymentIntent.id}`);
  },

  /**
   * Process refund
   */
  async refund(paymentIntentId, amount = null) {
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      amount: amount // If null, refunds full amount
    });

    // Update purchase record
    await Purchase.findOneAndUpdate(
      { stripePaymentId: paymentIntentId },
      { status: 'refunded' }
    );

    return refund;
  }
};
