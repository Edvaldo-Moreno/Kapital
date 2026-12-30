/* ============================================================
 * KAPITAL — Implementação de demonstração da ApiService.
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
  Withdrawal,
} from '../../lib/types';
import type { AdminApi, ApiService } from '../api';
import { demoStore } from './store';

const TOKEN_KEY = 'kapital.demo.session';
const PAGE_SIZE = 20;

function readToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
}

function writeToken(token: string, remember: boolean): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(TOKEN_KEY);
  (remember ? window.localStorage : window.sessionStorage).setItem(TOKEN_KEY, token);
}

function clearToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
}

function page<T>(items: T[], total: number, page: number, pageSize = PAGE_SIZE): Paginated<T> {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

class DemoApi implements ApiService {
  readonly mode = 'demo' as const;
  private listeners = new Set<(user: AuthUser | null) => void | Promise<void>>();

  private async currentUser(): Promise<AuthUser | null> {
    return demoStore.sessionUser(readToken());
  }

  private async requireUser(): Promise<AuthUser> {
    const user = await this.currentUser();
    if (!user) throw new Error('Sessão expirada. Inicie sessão novamente.');
    return user;
  }

  private emit(user: AuthUser | null): void {
    this.listeners.forEach((listener) => void listener(user));
  }

  auth = {
    signUp: async (input: SignUpInput): Promise<AuthUser> => {
      const user = await demoStore.signUp(input);
      const { token } = await demoStore.signIn(input.phone, input.password, false);
      writeToken(token, false);
      this.emit(user);
      return user;
    },
    signIn: async (phone: string, password: string, remember: boolean): Promise<AuthUser> => {
      const { user, token } = await demoStore.signIn(phone, password, remember);
      writeToken(token, remember);
      this.emit(user);
      return user;
    },
    signOut: async (): Promise<void> => {
      const token = readToken();
      if (token) await demoStore.signOut(token);
      clearToken();
      this.emit(null);
    },
    getSession: (): Promise<AuthUser | null> => this.currentUser(),
    onChange: (listener: (user: AuthUser | null) => void | Promise<void>): (() => void) => {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    },
    requestRecovery: async (phone: string): Promise<string> => {
      await demoStore.init();
      void phone;
      return 'Modo demonstração: a recuperação de acesso é feita pela administração. Em produção, a ligação de redefinição será enviada pelo Supabase.';
    },
    updatePassword: async (current: string, next: string): Promise<void> => {
      const user = await this.requireUser();
      await demoStore.updatePassword(user.id, current, next);
    },
  };

  dashboard = async (): Promise<DashboardData> => {
    const user = await this.requireUser();
    return demoStore.dashboard(user.id);
  };

  deposits = {
    list: async (p: number): Promise<Paginated<Deposit>> => {
      const user = await this.requireUser();
      const { items, total } = await demoStore.listDeposits(user.id, p, PAGE_SIZE);
      return page(items, total, p);
    },
    create: async (input: CreateDepositInput): Promise<Deposit> => {
      const user = await this.requireUser();
      return demoStore.createDeposit(user.id, input);
    },
    receiptUrl: async (depositId: string): Promise<string | null> => {
      const user = await this.requireUser();
      const deposit = await demoStore.getDepositReceipt(depositId, user.id);
      return deposit.receiptDataUrl;
    },
  };

  withdrawals = {
    list: async (p: number): Promise<Paginated<Withdrawal>> => {
      const user = await this.requireUser();
      const { items, total } = await demoStore.listWithdrawals(user.id, p, PAGE_SIZE);
      return page(items, total, p);
    },
    create: async (input: CreateWithdrawalInput): Promise<Withdrawal> => {
      const user = await this.requireUser();
      return demoStore.requestWithdrawal(user.id, input);
    },
  };

  plans = {
    list: (): Promise<InvestmentPlan[]> => demoStore.listPlans(),
    invest: async (planId: string): Promise<Investment> => {
      const user = await this.requireUser();
      return demoStore.invest(user.id, planId);
    },
    investments: async (): Promise<Investment[]> => {
      const user = await this.requireUser();
      return demoStore.listInvestments(user.id);
    },
  };

  vipStatus = async () => {
    const user = await this.requireUser();
    return demoStore.getVipStatus(user.id);
  };

  transactions = async (
    p: number,
    filter?: { type?: string; direction?: string },
  ): Promise<Paginated<Transaction>> => {
    const user = await this.requireUser();
    const { items, total } = await demoStore.listTransactions(user.id, p, PAGE_SIZE, filter);
    return page(items, total, p);
  };

  team = async (): Promise<TeamData> => {
    const user = await this.requireUser();
    return demoStore.team(user.id);
  };

  profile = async (): Promise<ProfileData> => {
    const user = await this.requireUser();
    return demoStore.profile(user.id);
  };

  updateProfileName = async (fullName: string): Promise<void> => {
    const user = await this.requireUser();
    await demoStore.updateProfileName(user.id, fullName);
  };

  paymentMethods = async (): Promise<PaymentMethod[]> => demoStore.listPaymentMethods();

  settings = async (): Promise<PlatformSettings> => demoStore.getSettings();

  admin: AdminApi = {
    stats: async (): Promise<AdminStats> => {
      const user = await this.requireUser();
      if (user.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.adminStats();
    },
    users: async (query: string, p: number): Promise<Paginated<AdminUserRow>> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      const { items, total } = await demoStore.adminListUsers(query, p, PAGE_SIZE);
      return page(items, total, p);
    },
    setUserStatus: async (userId: string, status: 'active' | 'blocked'): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.adminSetUserStatus(admin.id, userId, status);
    },
    resetUserPassword: async (userId: string, newPassword: string): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.adminResetPassword(userId, newPassword);
    },
    deposits: async (status: string, p: number): Promise<Paginated<Deposit>> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      const { items, total } = await demoStore.adminListDeposits(status, p, PAGE_SIZE);
      return page(items, total, p);
    },
    approveDeposit: async (id: string): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.approveDeposit(id, admin.id);
    },
    rejectDeposit: async (id: string, reason: string): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.rejectDeposit(id, admin.id, reason);
    },
    withdrawals: async (status: string, p: number): Promise<Paginated<Withdrawal>> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      const { items, total } = await demoStore.adminListWithdrawals(status, p, PAGE_SIZE);
      return page(items, total, p);
    },
    approveWithdrawal: async (id: string): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.approveWithdrawal(id, admin.id);
    },
    rejectWithdrawal: async (id: string, reason: string): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.rejectWithdrawal(id, admin.id, reason);
    },
    markWithdrawalPaid: async (id: string): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.markWithdrawalPaid(id, admin.id);
    },
    investments: async (): Promise<Investment[]> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.adminListInvestments();
    },
    completeInvestment: async (id: string, earnings?: number): Promise<void> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      await demoStore.completeInvestment(id, admin.id, earnings ?? 0);
    },
    plans: async (): Promise<InvestmentPlan[]> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.listPlans();
    },
    createPlan: async (plan): Promise<InvestmentPlan> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.createPlan(admin.id, plan);
    },
    updatePlan: async (id: string, patch: Partial<InvestmentPlan>): Promise<InvestmentPlan> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.updatePlan(admin.id, id, patch);
    },
    setPlanStatus: async (id: string, status: InvestmentPlan['status']): Promise<InvestmentPlan> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.setPlanStatus(admin.id, id, status);
    },
    paymentMethods: async (): Promise<PaymentMethod[]> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.listPaymentMethods();
    },
    updatePaymentMethod: async (
      key: PaymentMethodKey,
      patch: Partial<PaymentMethod>,
    ): Promise<PaymentMethod> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.updatePaymentMethod(admin.id, key, patch);
    },
    updateSettings: async (patch: Partial<PlatformSettings>): Promise<PlatformSettings> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      return demoStore.updateSettings(admin.id, patch);
    },
    logs: async (p: number): Promise<Paginated<ActivityLog>> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      const { items, total } = await demoStore.listLogs(p, 30);
      return page(items, total, p, 30);
    },
    receiptUrl: async (depositId: string): Promise<string | null> => {
      const admin = await this.requireUser();
      if (admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
      const deposit = await demoStore.getDepositReceipt(depositId, admin.id);
      return deposit.receiptDataUrl;
    },
  };
}

export const demoApi: ApiService = new DemoApi();
