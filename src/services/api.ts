/* ============================================================
 * KAPITAL — Contrato de serviços
 * O frontend depende apenas desta interface. Existem duas
 * implementações: Supabase (produção) e demo (navegador).
 * ============================================================ */

import type {
  ActivityLog,
  AdminStats,
  AdminUserRow,
  AuthUser,
  CreateDepositInput,
  CreateWithdrawalInput,
  DashboardData,
  Deposit,
  Investment,
  InvestmentPlan,
  Paginated,
  PaymentMethod,
  PaymentMethodKey,
  PlatformSettings,
  ProfileData,
  SignUpInput,
  TeamData,
  Transaction,
  UserVipStatus,
  Withdrawal,
} from '../lib/types';

export interface AdminApi {
  stats(): Promise<AdminStats>;
  users(query: string, page: number): Promise<Paginated<AdminUserRow>>;
  setUserStatus(userId: string, status: 'active' | 'blocked'): Promise<void>;
  resetUserPassword(userId: string, newPassword: string): Promise<void>;
  deposits(status: string, page: number): Promise<Paginated<Deposit>>;
  approveDeposit(id: string): Promise<void>;
  rejectDeposit(id: string, reason: string): Promise<void>;
  withdrawals(status: string, page: number): Promise<Paginated<Withdrawal>>;
  approveWithdrawal(id: string): Promise<void>;
  rejectWithdrawal(id: string, reason: string): Promise<void>;
  markWithdrawalPaid(id: string): Promise<void>;
  investments(): Promise<Investment[]>;
  completeInvestment(id: string, earnings?: number): Promise<void>;
  plans(): Promise<InvestmentPlan[]>;
  createPlan(
    plan: Omit<InvestmentPlan, 'id' | 'createdAt' | 'updatedAt' | 'status'> & {
      status?: InvestmentPlan['status'];
    },
  ): Promise<InvestmentPlan>;
  updatePlan(id: string, patch: Partial<InvestmentPlan>): Promise<InvestmentPlan>;
  setPlanStatus(id: string, status: InvestmentPlan['status']): Promise<InvestmentPlan>;
  paymentMethods(): Promise<PaymentMethod[]>;
  updatePaymentMethod(
    key: PaymentMethodKey,
    patch: Partial<PaymentMethod>,
  ): Promise<PaymentMethod>;
  updateSettings(patch: Partial<PlatformSettings>): Promise<PlatformSettings>;
  logs(page: number): Promise<Paginated<ActivityLog>>;
  receiptUrl(depositId: string): Promise<string | null>;
}

export interface ApiService {
  readonly mode: 'demo' | 'supabase';
  auth: {
    signUp(input: SignUpInput): Promise<AuthUser>;
    signIn(phone: string, password: string, remember: boolean): Promise<AuthUser>;
    signOut(): Promise<void>;
    getSession(): Promise<AuthUser | null>;
    onChange(listener: (user: AuthUser | null) => Promise<void> | void): () => void;
    requestRecovery(phone: string): Promise<string>;
    updatePassword(current: string, next: string): Promise<void>;
  };
  dashboard(): Promise<DashboardData>;
  deposits: {
    list(page: number): Promise<Paginated<Deposit>>;
    create(input: CreateDepositInput): Promise<Deposit>;
    receiptUrl(depositId: string): Promise<string | null>;
  };
  withdrawals: {
    list(page: number): Promise<Paginated<Withdrawal>>;
    create(input: CreateWithdrawalInput): Promise<Withdrawal>;
  };
  plans: {
    list(): Promise<InvestmentPlan[]>;
    invest(planId: string): Promise<Investment>;
    investments(): Promise<Investment[]>;
  };
  vipStatus?(): Promise<UserVipStatus | null>;
  availablePlans?(): Promise<InvestmentPlan[]>;
  transactions(
    page: number,
    filter?: { type?: string; direction?: string },
  ): Promise<Paginated<Transaction>>;
  team(): Promise<TeamData>;
  profile(): Promise<ProfileData>;
  updateProfileName(fullName: string): Promise<void>;
  paymentMethods(): Promise<PaymentMethod[]>;
  settings(): Promise<PlatformSettings>;
  admin: AdminApi;
}

const hasSupabaseEnv =
  Boolean(import.meta.env.VITE_SUPABASE_URL) &&
  Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY);

let instance: ApiService | null = null;

export async function getApi(): Promise<ApiService> {
  if (instance) return instance;
  if (hasSupabaseEnv) {
    const mod = await import('./supabase/api');
    instance = mod.supabaseApi;
  } else {
    const mod = await import('./demo/api');
    instance = mod.demoApi;
  }
  return instance;
}

export function appMode(): 'demo' | 'supabase' {
  return hasSupabaseEnv ? 'supabase' : 'demo';
}
