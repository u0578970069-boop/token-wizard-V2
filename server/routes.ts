import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./auth";
import { openaiService } from "./openai";
import { stripeService } from "./stripe";
import { compressionService } from "./compression";
import { z } from "zod";
import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('STRIPE_SECRET_KEY not found, Stripe functionality will be disabled');
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  setupAuth(app);

  // Get user with wallet info
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Get wallet info
      let wallet = await storage.getWallet(userId);
      if (!wallet) {
        wallet = await storage.createWallet({ userId });
      }
      
      res.json({ ...user, wallet });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Chat routes
  app.post('/api/chat/estimate', isAuthenticated, async (req: any, res) => {
    try {
      const { messages, model = 'gpt-4o', compressionMode = 'balanced' } = req.body;
      
      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ message: "Messages array is required" });
      }

      const estimate = await openaiService.estimateTokens(messages, model, compressionMode);
      res.json(estimate);
    } catch (error) {
      console.error("Error estimating tokens:", error);
      res.status(500).json({ message: "Failed to estimate tokens" });
    }
  });

  app.post('/api/chat/send', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { 
        conversationId, 
        messages, 
        model = 'gpt-4o', 
        temperature = 0.7,
        maxTokens,
        compressionMode = 'balanced',
        idempotencyKey
      } = req.body;

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ message: "Messages array is required" });
      }

      // Check user balance
      const currentBalance = await storage.getUserBalance(userId);
      const estimate = await openaiService.estimateTokens(messages, model, compressionMode);
      
      if (currentBalance < estimate.costMinor) {
        return res.status(402).json({ 
          message: "Insufficient balance",
          required: estimate.costMinor,
          current: currentBalance
        });
      }

      // Get or create conversation
      let conversation;
      if (conversationId) {
        conversation = await storage.getConversation(conversationId);
        if (!conversation) {
          return res.status(404).json({ message: "Conversation not found" });
        }
      } else {
        conversation = await storage.createConversation({
          userId,
          title: messages[0]?.content?.substring(0, 50) || "New conversation"
        });
      }

      // Apply compression if enabled
      let processedMessages = messages;
      let compressionStats = null;
      
      if (compressionMode !== 'off') {
        const compressionResult = await compressionService.compressMessages(messages, compressionMode);
        processedMessages = compressionResult.messages;
        compressionStats = compressionResult.stats;
      }

      // Send to OpenAI
      const response = await openaiService.sendChat(processedMessages, {
        model,
        temperature,
        maxTokens,
        stream: false
      });

      // Save user message
      const userMessage = await storage.createMessage({
        conversationId: conversation.id,
        role: 'user',
        contentJson: { content: messages[messages.length - 1].content },
        model,
        temperature,
        maxTokens,
        compressionMode
      });

      // Save assistant message
      const assistantMessage = await storage.createMessage({
        conversationId: conversation.id,
        role: 'assistant',
        contentJson: { content: response.content },
        model,
        temperature,
        maxTokens,
        compressionMode
      });

      // Record usage
      const usageSample = await storage.createUsageSample({
        messageId: assistantMessage.id,
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
        promptTokensPrecompress: compressionStats?.originalTokens,
        compressionRatio: compressionStats?.ratio?.toString(),
        costMinor: response.usage.costMinor,
        latencyMs: response.latencyMs
      });

      // Debit user account
      await storage.createLedgerEntry({
        userId,
        type: 'debit',
        amountMinor: response.usage.costMinor,
        method: 'chat',
        referenceId: conversation.id,
        metadataJson: {
          messageId: assistantMessage.id,
          model,
          tokens: response.usage
        }
      });

      // Update wallet balance
      const newBalance = currentBalance - response.usage.costMinor;
      await storage.updateWalletBalance(userId, newBalance);

      res.json({
        conversationId: conversation.id,
        message: {
          id: assistantMessage.id,
          content: response.content,
          role: 'assistant',
          createdAt: assistantMessage.createdAt
        },
        usage: response.usage,
        compressionStats,
        newBalance
      });

    } catch (error) {
      console.error("Error sending chat:", error);
      res.status(500).json({ message: "Failed to send chat message" });
    }
  });

  // Wallet routes
  app.get('/api/wallet', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      let wallet = await storage.getWallet(userId);
      if (!wallet) {
        wallet = await storage.createWallet({ userId });
      }
      
      const balance = await storage.getUserBalance(userId);
      const ledgerEntries = await storage.getLedgerEntries(userId, 10);
      const payments = await storage.getUserPayments(userId, 10);
      
      res.json({
        wallet: { ...wallet, balanceMinor: balance },
        ledgerEntries,
        payments
      });
    } catch (error) {
      console.error("Error fetching wallet:", error);
      res.status(500).json({ message: "Failed to fetch wallet" });
    }
  });

  app.post('/api/wallet/auto-recharge', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { enabled, amountMinor, thresholdMinor, monthlyCapMinor } = req.body;
      
      const wallet = await storage.updateWalletSettings(userId, {
        autoRechargeEnabled: enabled,
        autoAmountMinor: amountMinor,
        thresholdMinor,
        monthlyCapMinor
      });
      
      res.json(wallet);
    } catch (error) {
      console.error("Error updating auto-recharge:", error);
      res.status(500).json({ message: "Failed to update auto-recharge settings" });
    }
  });

  // Stripe payment routes
  if (process.env.STRIPE_SECRET_KEY) {
    app.post("/api/create-payment-intent", isAuthenticated, async (req: any, res) => {
      try {
        const userId = req.user.claims.sub;
        const { amountMinor } = req.body;
        
        if (!amountMinor || amountMinor < 100) { // Minimum $1.00
          return res.status(400).json({ message: "Invalid amount" });
        }

        const paymentIntent = await stripeService.createPaymentIntent(amountMinor);
        
        // Create payment record
        await storage.createPayment({
          userId,
          psp: 'stripe',
          amountMinor,
          intentId: paymentIntent.id,
          status: 'pending'
        });

        res.json({ 
          clientSecret: paymentIntent.client_secret,
          paymentIntentId: paymentIntent.id
        });
      } catch (error: any) {
        console.error("Error creating payment intent:", error);
        res.status(500).json({ message: "Error creating payment intent: " + error.message });
      }
    });

    // Stripe webhook handler
    app.post('/api/webhooks/stripe', async (req, res) => {
      const sig = req.headers['stripe-signature'] as string;
      let event: Stripe.Event;

      try {
        event = stripeService.constructEvent(req.body, sig);
      } catch (err: any) {
        console.error('Webhook signature verification failed:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
      }

      try {
        await stripeService.handleWebhook(event, storage);
        res.json({ received: true });
      } catch (error) {
        console.error('Error handling webhook:', error);
        res.status(500).json({ error: 'Webhook handling failed' });
      }
    });
  }

  // Conversation routes
  app.get('/api/conversations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { limit = 20, offset = 0 } = req.query;
      
      const conversations = await storage.getUserConversations(userId, parseInt(limit), parseInt(offset));
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.get('/api/conversations/:id/messages', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { limit = 50, offset = 0 } = req.query;
      
      const messages = await storage.getConversationMessages(id, parseInt(limit), parseInt(offset));
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Usage stats
  app.get('/api/usage/stats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { fromDate, toDate } = req.query;
      
      const stats = await storage.getUserUsageStats(
        userId,
        fromDate ? new Date(fromDate as string) : undefined,
        toDate ? new Date(toDate as string) : undefined
      );
      
      res.json(stats);
    } catch (error) {
      console.error("Error fetching usage stats:", error);
      res.status(500).json({ message: "Failed to fetch usage stats" });
    }
  });

  // Admin routes (TODO: Add proper admin role checking)
  app.get('/api/admin/users', isAuthenticated, async (req: any, res) => {
    try {
      // TODO: Check if user is admin
      const { limit = 50, offset = 0 } = req.query;
      
      const users = await storage.getUsersWithBalances(parseInt(limit), parseInt(offset));
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get('/api/admin/stats', isAuthenticated, async (req: any, res) => {
    try {
      // TODO: Check if user is admin
      const stats = await storage.getSystemStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res.status(500).json({ message: "Failed to fetch admin stats" });
    }
  });

  app.post('/api/admin/users/:id/credit', isAuthenticated, async (req: any, res) => {
    try {
      // TODO: Check if user is admin
      const adminUserId = req.user.claims.sub;
      const { id: targetUserId } = req.params;
      const { amountMinor, reason } = req.body;
      
      if (!amountMinor || amountMinor <= 0) {
        return res.status(400).json({ message: "Invalid amount" });
      }

      // Create ledger entry
      await storage.createLedgerEntry({
        userId: targetUserId,
        type: 'credit',
        amountMinor,
        method: 'adjustment',
        metadataJson: { reason, adminUserId }
      });

      // Update wallet balance
      const currentBalance = await storage.getUserBalance(targetUserId);
      await storage.updateWalletBalance(targetUserId, currentBalance + amountMinor);

      // Create audit log
      await storage.createAdminAudit({
        adminUserId,
        action: 'manual_credit',
        targetUserId,
        reason,
        metadataJson: { amountMinor }
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error adding credit:", error);
      res.status(500).json({ message: "Failed to add credit" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
