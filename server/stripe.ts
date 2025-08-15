import Stripe from "stripe";
import type { IStorage } from "./storage";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY environment variable is required');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2024-11-20.acacia",
});

class StripeService {
  async createPaymentIntent(amountMinor: number, currency = 'usd'): Promise<Stripe.PaymentIntent> {
    return await stripe.paymentIntents.create({
      amount: amountMinor,
      currency,
      automatic_payment_methods: {
        enabled: true,
      },
      metadata: {
        type: 'wallet_topup'
      }
    });
  }

  constructEvent(body: Buffer, signature: string): Stripe.Event {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error('STRIPE_WEBHOOK_SECRET environment variable is required');
    }
    
    return stripe.webhooks.constructEvent(body, signature, webhookSecret);
  }

  async handleWebhook(event: Stripe.Event, storage: IStorage): Promise<void> {
    console.log('Processing Stripe webhook:', event.type);

    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent, storage);
        break;
        
      case 'payment_intent.payment_failed':
        await this.handlePaymentFailed(event.data.object as Stripe.PaymentIntent, storage);
        break;
        
      case 'charge.dispute.created':
        await this.handleChargebackCreated(event.data.object as Stripe.Dispute, storage);
        break;
        
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  }

  private async handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent, storage: IStorage): Promise<void> {
    try {
      // Find the payment record
      const payment = await storage.getPayment(paymentIntent.id);
      if (!payment) {
        console.error('Payment record not found for intent:', paymentIntent.id);
        return;
      }

      // Update payment status
      await storage.updatePayment(payment.id, {
        status: 'succeeded',
        eventIdsJson: [paymentIntent.id]
      });

      // Create credit ledger entry
      await storage.createLedgerEntry({
        userId: payment.userId,
        type: 'credit',
        amountMinor: payment.amountMinor,
        method: 'topup',
        referenceId: payment.id,
        metadataJson: {
          paymentIntentId: paymentIntent.id,
          psp: 'stripe'
        }
      });

      // Update wallet balance
      const currentBalance = await storage.getUserBalance(payment.userId);
      await storage.updateWalletBalance(payment.userId, currentBalance + payment.amountMinor);

      console.log(`Payment succeeded for user ${payment.userId}: $${payment.amountMinor / 100}`);

    } catch (error) {
      console.error('Error handling payment success:', error);
      throw error;
    }
  }

  private async handlePaymentFailed(paymentIntent: Stripe.PaymentIntent, storage: IStorage): Promise<void> {
    try {
      // Find the payment record
      const payment = await storage.getPayment(paymentIntent.id);
      if (!payment) {
        console.error('Payment record not found for intent:', paymentIntent.id);
        return;
      }

      // Update payment status
      await storage.updatePayment(payment.id, {
        status: 'failed',
        eventIdsJson: [paymentIntent.id]
      });

      console.log(`Payment failed for user ${payment.userId}: $${payment.amountMinor / 100}`);

    } catch (error) {
      console.error('Error handling payment failure:', error);
      throw error;
    }
  }

  private async handleChargebackCreated(dispute: Stripe.Dispute, storage: IStorage): Promise<void> {
    try {
      const charge = dispute.charge as Stripe.Charge;
      const paymentIntentId = charge.payment_intent as string;
      
      const payment = await storage.getPayment(paymentIntentId);
      if (!payment) {
        console.error('Payment record not found for chargeback:', paymentIntentId);
        return;
      }

      // Create debit ledger entry for chargeback
      await storage.createLedgerEntry({
        userId: payment.userId,
        type: 'debit',
        amountMinor: dispute.amount,
        method: 'chargeback',
        referenceId: payment.id,
        metadataJson: {
          disputeId: dispute.id,
          reason: dispute.reason,
          psp: 'stripe'
        }
      });

      // Update wallet balance
      const currentBalance = await storage.getUserBalance(payment.userId);
      await storage.updateWalletBalance(payment.userId, Math.max(0, currentBalance - dispute.amount));

      console.log(`Chargeback created for user ${payment.userId}: $${dispute.amount / 100}`);

    } catch (error) {
      console.error('Error handling chargeback:', error);
      throw error;
    }
  }
}

export const stripeService = new StripeService();
