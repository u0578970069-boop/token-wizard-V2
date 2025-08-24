import {
  users,
  wallets,
  ledgerEntries,
  payments,
  conversations,
  messages,
  usageSamples,
  adminAudit,
  type User,
  type UpsertUser,
  type CreateUser,
  type Wallet,
  type InsertWallet,
  type LedgerEntry,
  type InsertLedgerEntry,
  type Payment,
  type InsertPayment,
  type Conversation,
  type InsertConversation,
  type Message,
  type InsertMessage,
  type UsageSample,
  type InsertUsageSample,
  type AdminAudit,
  type InsertAdminAudit,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, gte, lte, sql } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: CreateUser | UpsertUser): Promise<User>;
  updateUserGoogleId(id: string, googleId: string): Promise<User>;
  updateUserLastLogin(id: string): Promise<User>;
  
  // Wallet operations
  getWallet(userId: string): Promise<Wallet | undefined>;
  createWallet(wallet: InsertWallet): Promise<Wallet>;
  updateWalletBalance(userId: string, balanceMinor: number): Promise<Wallet>;
  updateWalletSettings(userId: string, settings: Partial<InsertWallet>): Promise<Wallet>;
  
  // Ledger operations
  createLedgerEntry(entry: InsertLedgerEntry): Promise<LedgerEntry>;
  getLedgerEntries(userId: string, limit?: number, offset?: number): Promise<LedgerEntry[]>;
  getUserBalance(userId: string): Promise<number>;
  
  // Payment operations
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePayment(id: string, updates: Partial<InsertPayment>): Promise<Payment>;
  getPayment(id: string): Promise<Payment | undefined>;
  getUserPayments(userId: string, limit?: number, offset?: number): Promise<Payment[]>;
  
  // Conversation operations
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  getUserConversations(userId: string, limit?: number, offset?: number): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | undefined>;
  updateConversationTitle(id: string, title: string): Promise<Conversation>;
  
  // Message operations
  createMessage(message: InsertMessage): Promise<Message>;
  getConversationMessages(conversationId: string, limit?: number, offset?: number): Promise<Message[]>;
  getMessage(id: string): Promise<Message | undefined>;
  
  // Usage tracking
  createUsageSample(sample: InsertUsageSample): Promise<UsageSample>;
  getUserUsageStats(userId: string, fromDate?: Date, toDate?: Date): Promise<{
    totalCostMinor: number;
    totalTokens: number;
    totalMessages: number;
    avgCompressionRatio: number;
  }>;
  
  // Admin operations
  createAdminAudit(audit: InsertAdminAudit): Promise<AdminAudit>;
  getAllUsers(limit?: number, offset?: number): Promise<User[]>;
  getUsersWithBalances(limit?: number, offset?: number): Promise<(User & { wallet?: Wallet })[]>;
  getSystemStats(): Promise<{
    totalUsers: number;
    totalRevenue: number;
    totalApiCalls: number;
    avgTokenSavings: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    return user;
  }

  async createUser(userData: CreateUser | UpsertUser): Promise<User> {
    const [user] = await db.insert(users).values(userData).returning();
    return user;
  }

  async updateUserGoogleId(id: string, googleId: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ googleId, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateUserLastLogin(id: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  // Wallet operations
  async getWallet(userId: string): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId));
    return wallet;
  }

  async createWallet(wallet: InsertWallet): Promise<Wallet> {
    const [newWallet] = await db.insert(wallets).values(wallet).returning();
    return newWallet;
  }

  async updateWalletBalance(userId: string, balanceMinor: number): Promise<Wallet> {
    const [wallet] = await db
      .update(wallets)
      .set({ balanceMinor, updatedAt: new Date() })
      .where(eq(wallets.userId, userId))
      .returning();
    return wallet;
  }

  async updateWalletSettings(userId: string, settings: Partial<InsertWallet>): Promise<Wallet> {
    const [wallet] = await db
      .update(wallets)
      .set({ ...settings, updatedAt: new Date() })
      .where(eq(wallets.userId, userId))
      .returning();
    return wallet;
  }

  // Ledger operations
  async createLedgerEntry(entry: InsertLedgerEntry): Promise<LedgerEntry> {
    const [ledgerEntry] = await db.insert(ledgerEntries).values(entry).returning();
    return ledgerEntry;
  }

  async getLedgerEntries(userId: string, limit = 50, offset = 0): Promise<LedgerEntry[]> {
    return await db
      .select()
      .from(ledgerEntries)
      .where(eq(ledgerEntries.userId, userId))
      .orderBy(desc(ledgerEntries.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getUserBalance(userId: string): Promise<number> {
    const result = await db
      .select({
        balance: sql<number>`COALESCE(SUM(CASE WHEN type = 'credit' THEN amount_minor ELSE -amount_minor END), 0)`,
      })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.userId, userId));
    
    return result[0]?.balance || 0;
  }

  // Payment operations
  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [newPayment] = await db.insert(payments).values(payment).returning();
    return newPayment;
  }

  async updatePayment(id: string, updates: Partial<InsertPayment>): Promise<Payment> {
    const [payment] = await db
      .update(payments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(payments.id, id))
      .returning();
    return payment;
  }

  async getPayment(id: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment;
  }

  async getUserPayments(userId: string, limit = 50, offset = 0): Promise<Payment[]> {
    return await db
      .select()
      .from(payments)
      .where(eq(payments.userId, userId))
      .orderBy(desc(payments.createdAt))
      .limit(limit)
      .offset(offset);
  }

  // Conversation operations
  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    const [newConversation] = await db.insert(conversations).values(conversation).returning();
    return newConversation;
  }

  async getUserConversations(userId: string, limit = 50, offset = 0): Promise<Conversation[]> {
    return await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.userId, userId), eq(conversations.archivedAt, null)))
      .orderBy(desc(conversations.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conversation;
  }

  async updateConversationTitle(id: string, title: string): Promise<Conversation> {
    const [conversation] = await db
      .update(conversations)
      .set({ title })
      .where(eq(conversations.id, id))
      .returning();
    return conversation;
  }

  // Message operations
  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db.insert(messages).values(message).returning();
    return newMessage;
  }

  async getConversationMessages(conversationId: string, limit = 100, offset = 0): Promise<Message[]> {
    return await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt)
      .limit(limit)
      .offset(offset);
  }

  async getMessage(id: string): Promise<Message | undefined> {
    const [message] = await db.select().from(messages).where(eq(messages.id, id));
    return message;
  }

  // Usage tracking
  async createUsageSample(sample: InsertUsageSample): Promise<UsageSample> {
    const [usageSample] = await db.insert(usageSamples).values(sample).returning();
    return usageSample;
  }

  async getUserUsageStats(userId: string, fromDate?: Date, toDate?: Date): Promise<{
    totalCostMinor: number;
    totalTokens: number;
    totalMessages: number;
    avgCompressionRatio: number;
  }> {
    let query = db
      .select({
        totalCostMinor: sql<number>`COALESCE(SUM(cost_minor), 0)`,
        totalTokens: sql<number>`COALESCE(SUM(prompt_tokens + completion_tokens), 0)`,
        totalMessages: sql<number>`COUNT(*)`,
        avgCompressionRatio: sql<number>`COALESCE(AVG(compression_ratio), 0)`,
      })
      .from(usageSamples)
      .innerJoin(messages, eq(usageSamples.messageId, messages.id))
      .innerJoin(conversations, eq(messages.conversationId, conversations.id))
      .where(eq(conversations.userId, userId));

    if (fromDate) {
      query = query.where(gte(usageSamples.createdAt, fromDate));
    }
    if (toDate) {
      query = query.where(lte(usageSamples.createdAt, toDate));
    }

    const result = await query;
    return result[0] || { totalCostMinor: 0, totalTokens: 0, totalMessages: 0, avgCompressionRatio: 0 };
  }

  // Admin operations
  async createAdminAudit(audit: InsertAdminAudit): Promise<AdminAudit> {
    const [adminAuditEntry] = await db.insert(adminAudit).values(audit).returning();
    return adminAuditEntry;
  }

  async getAllUsers(limit = 50, offset = 0): Promise<User[]> {
    return await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getUsersWithBalances(limit = 50, offset = 0): Promise<(User & { wallet?: Wallet })[]> {
    const result = await db
      .select()
      .from(users)
      .leftJoin(wallets, eq(users.id, wallets.userId))
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    return result.map(row => ({
      ...row.users,
      wallet: row.wallets || undefined,
    }));
  }

  async getSystemStats(): Promise<{
    totalUsers: number;
    totalRevenue: number;
    totalApiCalls: number;
    avgTokenSavings: number;
  }> {
    const [userCount] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(users);

    const [revenueData] = await db
      .select({ 
        total: sql<number>`COALESCE(SUM(amount_minor), 0)`
      })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.type, 'credit'));

    const [apiCallData] = await db
      .select({ 
        count: sql<number>`COUNT(*)`
      })
      .from(usageSamples)
      .where(gte(usageSamples.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))); // Last 24 hours

    const [compressionData] = await db
      .select({ 
        avg: sql<number>`COALESCE(AVG(compression_ratio), 0)`
      })
      .from(usageSamples)
      .where(sql`compression_ratio IS NOT NULL`);

    return {
      totalUsers: userCount.count,
      totalRevenue: revenueData.total,
      totalApiCalls: apiCallData.count,
      avgTokenSavings: compressionData.avg,
    };
  }
}

export const storage = new DatabaseStorage();
