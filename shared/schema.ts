import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  boolean,
  decimal,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table supporting email/password and Google OAuth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  password: varchar("password"), // null for OAuth-only users
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  emailVerified: boolean("email_verified").default(false),
  googleId: varchar("google_id").unique(), // Google OAuth ID
  locale: varchar("locale").default('en'),
  currency: varchar("currency").default('USD'),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Wallets table
export const wallets = pgTable("wallets", {
  userId: varchar("user_id").primaryKey().references(() => users.id),
  balanceMinor: integer("balance_minor").default(0), // balance in cents
  currency: varchar("currency").default('USD'),
  autoRechargeEnabled: boolean("auto_recharge_enabled").default(false),
  autoAmountMinor: integer("auto_amount_minor").default(2500), // $25.00 in cents
  thresholdMinor: integer("threshold_minor").default(500), // $5.00 in cents
  monthlyCapMinor: integer("monthly_cap_minor").default(10000), // $100.00 in cents
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Ledger entry types
export const ledgerTypeEnum = pgEnum('ledger_type', ['credit', 'debit']);
export const ledgerMethodEnum = pgEnum('ledger_method', ['chat', 'topup', 'refund', 'chargeback', 'adjustment']);

// Ledger entries table - append-only double-entry
export const ledgerEntries = pgTable("ledger_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  type: ledgerTypeEnum("type").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  currency: varchar("currency").default('USD'),
  method: ledgerMethodEnum("method").notNull(),
  referenceId: varchar("reference_id"), // conversation_id, payment_id, etc.
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Payment status enum
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'succeeded', 'failed', 'cancelled']);

// Payments table
export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  psp: varchar("psp").notNull(), // stripe, paypal, etc.
  methodDetailsJson: jsonb("method_details_json"),
  status: paymentStatusEnum("status").default('pending'),
  amountMinor: integer("amount_minor").notNull(),
  currency: varchar("currency").default('USD'),
  intentId: varchar("intent_id"), // Stripe payment intent ID
  eventIdsJson: jsonb("event_ids_json"), // PSP webhook event IDs
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Conversations table
export const conversations = pgTable("conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  title: varchar("title"),
  createdAt: timestamp("created_at").defaultNow(),
  archivedAt: timestamp("archived_at"),
});

// Message role enum
export const messageRoleEnum = pgEnum('message_role', ['user', 'assistant', 'system']);

// Messages table
export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => conversations.id),
  role: messageRoleEnum("role").notNull(),
  contentJson: jsonb("content_json").notNull(),
  model: varchar("model"),
  temperature: decimal("temperature", { precision: 3, scale: 2 }),
  maxTokens: integer("max_tokens"),
  compressionMode: varchar("compression_mode"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Usage samples table for tracking token usage and costs
export const usageSamples = pgTable("usage_samples", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  messageId: varchar("message_id").notNull().references(() => messages.id),
  promptTokens: integer("prompt_tokens").notNull(),
  completionTokens: integer("completion_tokens").notNull(),
  promptTokensPrecompress: integer("prompt_tokens_precompress"),
  compressionRatio: decimal("compression_ratio", { precision: 5, scale: 4 }),
  costMinor: integer("cost_minor").notNull(), // cost in cents
  latencyMs: integer("latency_ms"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Admin audit log
export const adminAudit = pgTable("admin_audit", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  adminUserId: varchar("admin_user_id").notNull().references(() => users.id),
  action: varchar("action").notNull(),
  targetUserId: varchar("target_user_id").references(() => users.id),
  reason: text("reason"),
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  wallet: one(wallets),
  ledgerEntries: many(ledgerEntries),
  payments: many(payments),
  conversations: many(conversations),
  adminAuditAsAdmin: many(adminAudit, { relationName: "adminUser" }),
  adminAuditAsTarget: many(adminAudit, { relationName: "targetUser" }),
}));

export const walletsRelations = relations(wallets, ({ one }) => ({
  user: one(users, {
    fields: [wallets.userId],
    references: [users.id],
  }),
}));

export const ledgerEntriesRelations = relations(ledgerEntries, ({ one }) => ({
  user: one(users, {
    fields: [ledgerEntries.userId],
    references: [users.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  user: one(users, {
    fields: [payments.userId],
    references: [users.id],
  }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, {
    fields: [conversations.userId],
    references: [users.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  usageSample: many(usageSamples),
}));

export const usageSamplesRelations = relations(usageSamples, ({ one }) => ({
  message: one(messages, {
    fields: [usageSamples.messageId],
    references: [messages.id],
  }),
}));

export const adminAuditRelations = relations(adminAudit, ({ one }) => ({
  adminUser: one(users, {
    fields: [adminAudit.adminUserId],
    references: [users.id],
    relationName: "adminUser",
  }),
  targetUser: one(users, {
    fields: [adminAudit.targetUserId],
    references: [users.id],
    relationName: "targetUser",
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
});

export const createUserSchema = insertUserSchema.omit({
  googleId: true,
});

export const insertWalletSchema = createInsertSchema(wallets).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertLedgerEntrySchema = createInsertSchema(ledgerEntries).omit({
  id: true,
  createdAt: true,
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertConversationSchema = createInsertSchema(conversations).omit({
  id: true,
  createdAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export const insertUsageSampleSchema = createInsertSchema(usageSamples).omit({
  id: true,
  createdAt: true,
});

export const insertAdminAuditSchema = createInsertSchema(adminAudit).omit({
  id: true,
  createdAt: true,
});

// Types
export type UpsertUser = z.infer<typeof insertUserSchema>;
export type CreateUser = z.infer<typeof createUserSchema>;
export type User = typeof users.$inferSelect;
export type Wallet = typeof wallets.$inferSelect;
export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type LedgerEntry = typeof ledgerEntries.$inferSelect;
export type InsertLedgerEntry = z.infer<typeof insertLedgerEntrySchema>;
export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type UsageSample = typeof usageSamples.$inferSelect;
export type InsertUsageSample = z.infer<typeof insertUsageSampleSchema>;
export type AdminAudit = typeof adminAudit.$inferSelect;
export type InsertAdminAudit = z.infer<typeof insertAdminAuditSchema>;
