/* ============================================================
 * KAPITAL — Tipos de domínio partilhados entre frontend,
 * serviços e camada de demonstração.
 * ============================================================ */

export type Role = 'user' | 'admin';
export type AccountStatus = 'active' | 'blocked';
export type DepositStatus = 'pending' | 'approved' | 'rejected';
export type WithdrawalStatus = 'pending' | 'processing' | 'paid' | 'rejected';
export type PaymentMethodKey = 'multicaixa' | 'paypay' | 'unitel' | 'iban';
export type PlanStatus = 'active' | 'inactive' | 'draft';
export type InvestmentStatus = 'active' | 'completed' | 'cancelled';
export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'investment'
  | 'investment_return'
  | 'adjustment';
export type Direction = 'credit' | 'debit';

export interface AuthUser {
  id: string;
  fullName: string;
  phone: string;
  role: Role;
  status: AccountStatus;
  referralCode: string;
  referredBy: string | null;
  createdAt: string;
}

export interface Wallet {
  available: number;
  invested: number;
  pendingWithdrawal: number;
  totalEarned: number;
  totalDeposited: number;
  totalWithdrawn: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  direction: Direction;
  balanceAfter: number;
  description: string;
  referenceId: string | null;
  createdAt: string;
}

export interface Deposit {
  id: string;
  userId: string;
  amount: number;
  method: PaymentMethodKey;
  status: DepositStatus;
  reference: string;
  receiptDataUrl: string | null;
  receiptHash: string | null;
  rejectionReason: string | null;
  reviewerId: string | null;
  idempotencyKey: string | null;
  createdAt: string;
  reviewedAt: string | null;
  userName?: string | null;
  userPhone?: string | null;
}

export interface Withdrawal {
  id: string;
  userId: string;
  amount: number;
  method: PaymentMethodKey;
  destination: string;
  status: WithdrawalStatus;
  rejectionReason: string | null;
  reviewerId: string | null;
  idempotencyKey: string | null;
  createdAt: string;
  reviewedAt: string;
  paidAt: string | null;
  userName?: string | null;
  userPhone?: string | null;
}

export type PlanCategory = 'short_term' | 'long_term';

export interface InvestmentPlan {
  id: string;
  name: string;
  entryAmount: number;
  durationDays: number | null;
  terms: string;
  expectedReturnPct: number | null;
  startDate: string | null;
  endDate: string | null;
  status: PlanStatus;
  createdAt: string;
  updatedAt: string;
  category?: PlanCategory;
  totalPayoutAmount?: number | null;
  requiredVipLevel?: number;
}

export interface UserVipStatus {
  userId: string;
  currentVipLevel: number;
  longTermInvestmentsCount: number;
  shortTermUnlocked: boolean;
}

export interface Investment {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  amount: number;
  expectedReturnPct: number | null;
  startDate: string;
  endDate: string | null;
  status: InvestmentStatus;
  earnings: number | null;
  createdAt: string;
  completedAt: string | null;
  durationDays?: number | null;
  totalPayoutAmount?: number | null;
  userName?: string | null;
  userPhone?: string | null;
}

export interface PaymentMethod {
  key: PaymentMethodKey;
  label: string;
  number: string;
  instructions: string;
  active: boolean;
}

export interface PlatformSettings {
  minDeposit: number;
  minWithdrawal: number;
  supportPhone: string;
  maintenance: boolean;
  maintenanceMessage: string;
}

export interface TeamMember {
  id: string;
  fullName: string;
  phone: string;
  joinedAt: string;
  investmentsCount: number;
}

export interface TeamStats {
  totalMembers: number;
  activeMembers: number;
  totalInvested: number;
  totalDeposited: number;
}

export interface ActivityLog {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  details: string;
  createdAt: string;
}

export interface DashboardData {
  user: AuthUser;
  wallet: Wallet;
  recentTransactions: Transaction[];
  teamCount: number;
  activeInvestments: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  blockedUsers: number;
  approvedDeposits: number;
  approvedDepositsAmount: number;
  pendingDeposits: number;
  pendingDepositsAmount: number;
  pendingWithdrawals: number;
  pendingWithdrawalsAmount: number;
  paidWithdrawalsAmount: number;
  totalVolume: number;
  activeInvestments: number;
  totalInvested: number;
}

export interface ProfileData {
  user: AuthUser;
  wallet: Wallet;
  teamCount: number;
  activity: ActivityLog[];
}

export interface TeamData {
  code: string;
  link: string;
  members: TeamMember[];
  stats: TeamStats;
  history: Array<{ id: string; name: string; joinedAt: string }>;
}

export interface SignUpInput {
  fullName: string;
  phone: string;
  password: string;
  referralCode?: string;
}

export interface CreateDepositInput {
  amount: number;
  method: PaymentMethodKey;
  reference: string;
  receiptFile: File;
  idempotencyKey?: string;
}

export interface CreateWithdrawalInput {
  amount: number;
  method: PaymentMethodKey;
  destination: string;
  idempotencyKey?: string;
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  phone: string;
  role: Role;
  status: AccountStatus;
  referralCode: string;
  createdAt: string;
  available: number;
  invested: number;
}
