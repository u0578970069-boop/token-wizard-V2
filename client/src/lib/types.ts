export interface User {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  emailVerified: boolean;
  locale: string;
  currency: string;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  wallet?: Wallet;
}

export interface Wallet {
  userId: string;
  balanceMinor: number;
  currency: string;
  autoRechargeEnabled: boolean;
  autoAmountMinor: number;
  thresholdMinor: number;
  monthlyCapMinor: number;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  type: 'credit' | 'debit';
  amountMinor: number;
  currency: string;
  method: 'chat' | 'topup' | 'refund' | 'chargeback' | 'adjustment';
  referenceId: string | null;
  metadataJson: any;
  createdAt: string;
}

export interface Payment {
  id: string;
  userId: string;
  psp: string;
  methodDetailsJson: any;
  status: 'pending' | 'succeeded' | 'failed' | 'cancelled';
  amountMinor: number;
  currency: string;
  intentId: string | null;
  eventIdsJson: any;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string | null;
  createdAt: string;
  archivedAt: string | null;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  tokens?: number;
  cost?: number;
  compressionSavings?: number;
}

export interface UsageSample {
  id: string;
  messageId: string;
  promptTokens: number;
  completionTokens: number;
  promptTokensPrecompress: number | null;
  compressionRatio: number | null;
  costMinor: number;
  latencyMs: number | null;
  createdAt: string;
}

export interface AdminAudit {
  id: string;
  adminUserId: string;
  action: string;
  targetUserId: string | null;
  reason: string | null;
  metadataJson: any;
  createdAt: string;
}

export interface SystemStats {
  totalUsers: number;
  totalRevenue: number;
  totalApiCalls: number;
  avgTokenSavings: number;
}

export interface UsageStats {
  totalCostMinor: number;
  totalTokens: number;
  totalMessages: number;
  avgCompressionRatio: number;
}
