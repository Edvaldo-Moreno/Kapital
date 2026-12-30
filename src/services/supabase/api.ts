/* ============================================================
 * KAPITAL — Implementação Supabase da ApiService (produção).
 * Todas as operações financeiras passam por RPC/Edge Functions com
 * verificação de permissões no servidor. O frontend nunca altera
 * saldos directamente.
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
} from '../../lib/types';
import type { AdminApi, ApiService } from '../api';
import { normalizePhone } from '../../lib/validation';
import { mapError, phoneToEmail, supabase } from './client';


async function functionError(error: unknown): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
    if (context && typeof context.json === 'function') {
      try {
        const data = (await context.json()) as { error?: string } | null;
        if (data?.error) return data.error;
      } catch {
        /* ignorar */
      }
    }
  }
  return error instanceof Error ? error.message : 'Erro inesperado.';
}

const PAGE_SIZE = 20;

function paginate<T>(items: T[], total: number, p: number): Paginated<T> {
  return {
    items,
    total,
    page: p,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

interface ProfileRow {
  id: string;
  full_name: string;
  phone: string;
  role: 'user' | 'admin';
  status: 'active' | 'blocked';
  referral_code: string;
  referred_by: string | null;
  created_at: string;
}

function mapProfile(row: ProfileRow): AuthUser {
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    status: row.status,
    referralCode: row.referral_code,
    referredBy: row.referred_by,
    createdAt: row.created_at,
  };
}

async function loadProfile(userId: string): Promise<AuthUser> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();
  if (error) throw mapError(error);
  if (!data) throw new Error('Perfil não encontrado. Contacte o suporte.');
  return mapProfile(data);
}

class SupabaseApi implements ApiService {
  readonly mode = 'supabase' as const;

  auth = {
    signUp: async (input: SignUpInput): Promise<AuthUser> => {
      const phone = normalizePhone(input.phone);
      const { data, error } = await supabase.auth.signUp({
        email: phoneToEmail(phone),
        password: input.password,
        options: {
          data: {
            full_name: input.fullName.trim(),
            phone,
            referral_code: input.referralCode?.trim().toUpperCase() || null,
          },
        },
      });
      if (error) throw mapError(error);
      if (!data.user || !data.session) {
        throw new Error(
          'Registo recebido, mas a confirmação de conta está activa. Desactive a confirmação de email no Supabase (Authentication → Providers) ou configure um fornecedor SMS.',
        );
      }
      return loadProfile(data.user.id);
    },

    signIn: async (phone: string, password: string): Promise<AuthUser> => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: phoneToEmail(phone),
        password,
      });
      if (error) throw mapError(error);
      if (!data.user) throw new Error('Não foi possível iniciar sessão.');
      return loadProfile(data.user.id);
    },

    signOut: async (): Promise<void> => {
      const { error } = await supabase.auth.signOut();
      if (error) throw mapError(error);
    },

    getSession: async (): Promise<AuthUser | null> => {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) return null;
      const id = data.session.user.id;
      try {
        return await loadProfile(id);
      } catch {
        // Tenta outra vez sem terminar a sessão (ex.: internet lenta).
        await new Promise((resolve) => setTimeout(resolve, 1500));
        return await loadProfile(id);
      }
    },

    onChange: (listener: (user: AuthUser | null) => void | Promise<void>): (() => void) => {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          void listener(null);
          return;
        }
        if (!session?.user) return;
        const id = session.user.id;
        // Fora do callback, para não bloquear o cliente do Supabase.
        setTimeout(() => {
          loadProfile(id)
            .then(listener)
            .catch((error) => console.warn('Falha ao ler o perfil', error));
        }, 0);
      });
      return () => data.subscription.unsubscribe();
    },

    requestRecovery: async (): Promise<string> => {
      // A autenticação é feita com um e-mail interno derivado do telefone.
      // Sem um fornecedor SMS ou SMTP real, não é possível entregar a ligação.
      return 'A recuperação por telefone depende de um fornecedor SMS configurado no Supabase (ou de um e-mail real associado à conta). Até lá, um administrador pode repor a palavra-passe com segurança no painel administrativo.';
    },

    updatePassword: async (current: string, next: string): Promise<void> => {
      const { data: session } = await supabase.auth.getSession();
      const email = session.session?.user.email;
      if (!email) throw new Error('Sessão expirada.');
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error) throw new Error('A palavra-passe actual está incorrecta.');
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw mapError(error);
    },
  };

  private async userId(): Promise<string> {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) throw new Error('Sessão expirada. Inicie sessão novamente.');
    return data.session.user.id;
  }

  private async wallet(userId: string) {
    const { data, error } = await supabase
      .from('wallets')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw mapError(error);
    return {
      available: Number(data?.available_balance ?? 0),
      invested: Number(data?.invested_balance ?? 0),
      pendingWithdrawal: Number(data?.pending_withdrawal ?? 0),
      totalEarned: Number(data?.total_earned ?? 0),
      totalDeposited: Number(data?.total_deposited ?? 0),
      totalWithdrawn: Number(data?.total_withdrawn ?? 0),
    };
  }

  private mapDeposit(row: any): Deposit {
    return {
      id: row.id,
      userId: row.user_id,
      amount: Number(row.amount),
      method: row.method,
      status: row.status,
      reference: row.reference ?? '',
      receiptDataUrl: null,
      receiptHash: row.receipt_hash,
      rejectionReason: row.rejection_reason,
      reviewerId: row.reviewer_id,
      idempotencyKey: row.idempotency_key ?? null,
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at,
      userName: row.profiles?.full_name ?? null,
      userPhone: row.profiles?.phone ?? null,
    };
  }

  private mapWithdrawal(row: any): Withdrawal {
    return {
      id: row.id,
      userId: row.user_id,
      amount: Number(row.amount),
      method: row.method,
      destination: row.destination,
      status: row.status,
      rejectionReason: row.rejection_reason,
      reviewerId: row.reviewer_id,
      idempotencyKey: row.idempotency_key ?? null,
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at ?? '',
      paidAt: row.paid_at,
      userName: row.profiles?.full_name ?? null,
      userPhone: row.profiles?.phone ?? null,
    };
  }

  private mapPlan(row: any): InvestmentPlan {
    return {
      id: row.id,
      name: row.name,
      entryAmount: Number(row.entry_amount),
      durationDays: row.duration_days,
      terms: row.terms ?? '',
      expectedReturnPct:
        row.expected_return_pct === null || row.expected_return_pct === undefined
          ? null
          : Number(row.expected_return_pct),
      startDate: row.start_date,
      endDate: row.end_date,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      category: row.category ?? 'long_term',
      totalPayoutAmount:
        row.total_payout_amount === null || row.total_payout_amount === undefined
          ? null
          : Number(row.total_payout_amount),
      requiredVipLevel:
        row.required_vip_level === null || row.required_vip_level === undefined
          ? row.category === 'short_term'
            ? 1
            : 0
          : Number(row.required_vip_level),
    };
  }

  private mapInvestment(row: any): Investment {
    return {
      id: row.id,
      userId: row.user_id,
      planId: row.plan_id,
      planName: row.plan_name,
      amount: Number(row.amount),
      expectedReturnPct:
        row.expected_return_pct === null || row.expected_return_pct === undefined
          ? null
          : Number(row.expected_return_pct),
      startDate: row.start_date,
      endDate: row.end_date,
      status: row.status,
      earnings: row.earnings === null || row.earnings === undefined ? null : Number(row.earnings),
      createdAt: row.created_at,
      completedAt: row.completed_at,
      userName: row.profiles?.full_name ?? null,
      userPhone: row.profiles?.phone ?? null,
    };
  }

  private mapTransaction(row: any): Transaction {
    return {
      id: row.id,
      userId: row.user_id,
      type: row.type,
      amount: Number(row.amount),
      direction: row.direction,
      balanceAfter: Number(row.balance_after),
      description: row.description,
      referenceId: row.reference_id,
      createdAt: row.created_at,
    };
  }

  dashboard = async (): Promise<DashboardData> => {
    const userId = await this.userId();
    const user = await loadProfile(userId);
    const [wallet, txs, team, investments] = await Promise.all([
      this.wallet(userId),
      supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.from('referrals').select('id', { count: 'exact' }).eq('referrer_id', userId),
      supabase
        .from('investments')
        .select('id', { count: 'exact' })
        .eq('user_id', userId)
        .eq('status', 'active'),
    ]);
    if (txs.error) throw mapError(txs.error);
    return {
      user,
      wallet,
      recentTransactions: (txs.data ?? []).map((r) => this.mapTransaction(r)),
      teamCount: team.count ?? 0,
      activeInvestments: investments.count ?? 0,
    };
  };

  deposits = {
    list: async (p: number): Promise<Paginated<Deposit>> => {
      const userId = await this.userId();
      const from = (p - 1) * PAGE_SIZE;
      const { data, error, count } = await supabase
        .from('deposits')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw mapError(error);
      return paginate((data ?? []).map((r) => this.mapDeposit(r)), count ?? 0, p);
    },
    create: async (input: CreateDepositInput): Promise<Deposit> => {
      const form = new FormData();
      form.append('amount', String(input.amount));
      form.append('method', input.method);
      form.append('reference', input.reference);
      form.append('idempotencyKey', input.idempotencyKey ?? crypto.randomUUID());
      form.append('file', input.receiptFile);
      const { data, error } = await supabase.functions.invoke('create-deposit', { body: form });
      if (error) {
        throw new Error(await functionError(error));
      }
      if (!data?.deposit) throw new Error('Resposta inválida do servidor.');
      return this.mapDeposit(data.deposit);
    },
    receiptUrl: async (depositId: string): Promise<string | null> => {
      const { data: row, error } = await supabase
        .from('deposits')
        .select('receipt_path')
        .eq('id', depositId)
        .maybeSingle();
      if (error) throw mapError(error);
      if (!row?.receipt_path) return null;
      const { data } = await supabase.storage.from('receipts').createSignedUrl(row.receipt_path, 120);
      return data?.signedUrl ?? null;
    },
  };

  withdrawals = {
    list: async (p: number): Promise<Paginated<Withdrawal>> => {
      const userId = await this.userId();
      const from = (p - 1) * PAGE_SIZE;
      const { data, error, count } = await supabase
        .from('withdrawals')
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw mapError(error);
      return paginate((data ?? []).map((r) => this.mapWithdrawal(r)), count ?? 0, p);
    },
    create: async (input: CreateWithdrawalInput): Promise<Withdrawal> => {
      const { data: newId, error } = await supabase.rpc('request_withdrawal', {
        p_amount: input.amount,
        p_method: input.method,
        p_destination: input.destination,
        p_idempotency_key: input.idempotencyKey ?? crypto.randomUUID(),
      });
      if (error) throw mapError(error);
      const { data } = await supabase
        .from('withdrawals')
        .select('*')
        .eq('id', newId)
        .maybeSingle();
      if (!data) throw new Error('Levantamento registado, mas não foi possível carregar os detalhes.');
      return this.mapWithdrawal(data);
    },
  };

  plans = {
    list: async (): Promise<InvestmentPlan[]> => {
      const { data, error } = await supabase
        .from('investment_plans')
        .select('*')
        .order('entry_amount', { ascending: true });
      if (error) throw mapError(error);
      return (data ?? []).map((r) => this.mapPlan(r));
    },
    invest: async (planId: string): Promise<Investment> => {
      const { data, error } = await supabase.rpc('invest', { p_plan_id: planId });
      if (error) throw mapError(error);
      const { data: row, error: fetchError } = await supabase
        .from('investments')
        .select('*')
        .eq('id', data)
        .maybeSingle();
      if (fetchError) throw mapError(fetchError);
      if (!row) throw new Error('Investimento criado, mas não foi possível carregar os detalhes.');
      return this.mapInvestment(row);
    },
    investments: async (): Promise<Investment[]> => {
      const userId = await this.userId();
      const { data, error } = await supabase
        .from('investments')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw mapError(error);
      return (data ?? []).map((r) => this.mapInvestment(r));
    },
  };

  vipStatus = async (): Promise<UserVipStatus | null> => {
    const userId = await this.userId();
    const { data, error } = await supabase
      .from('user_vip_status')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw mapError(error);
    if (!data) return null;
    return {
      userId: data.user_id,
      currentVipLevel: Number(data.current_vip_level ?? 0),
      longTermInvestmentsCount: Number(data.long_term_investments_count ?? 0),
      shortTermUnlocked: Boolean(data.short_term_unlocked ?? false),
    };
  };

  availablePlans = async (): Promise<InvestmentPlan[]> => {
    const { data, error } = await supabase
      .from('v_available_plans')
      .select('*')
      .order('entry_amount', { ascending: true });
    if (error) throw mapError(error);
    return (data ?? []).map((r) => this.mapPlan(r));
  };

  transactions = async (
    p: number,
    filter?: { type?: string; direction?: string },
  ): Promise<Paginated<Transaction>> => {
    const userId = await this.userId();
    const from = (p - 1) * PAGE_SIZE;
    let query = supabase
      .from('transactions')
      .select('*', { count: 'exact' })
      .eq('user_id', userId);
    if (filter?.type) query = query.eq('type', filter.type);
    if (filter?.direction) query = query.eq('direction', filter.direction);
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw mapError(error);
    return paginate((data ?? []).map((r) => this.mapTransaction(r)), count ?? 0, p);
  };

  team = async (): Promise<TeamData> => {
    const { data, error } = await supabase.rpc('get_team_overview');
    if (error) throw mapError(error);
    const raw = (data ?? {}) as any;
    const code = raw.code ?? '';
    return {
      code,
      link: `${window.location.origin}/registar?ref=${code}`,
      members: (raw.members ?? []).map((m: any) => ({
        id: m.id,
        fullName: m.fullName,
        phone: m.phone,
        joinedAt: m.joinedAt,
        investmentsCount: Number(m.investmentsCount ?? 0),
      })),
      stats: {
        totalMembers: Number(raw.stats?.totalMembers ?? 0),
        activeMembers: Number(raw.stats?.activeMembers ?? 0),
        totalInvested: Number(raw.stats?.totalInvested ?? 0),
        totalDeposited: Number(raw.stats?.totalDeposited ?? 0),
      },
      history: (raw.members ?? []).map((m: any) => ({
        id: m.id,
        name: m.fullName,
        joinedAt: m.joinedAt,
      })),
    };
  };

  profile = async (): Promise<ProfileData> => {
    const userId = await this.userId();
    const user = await loadProfile(userId);
    const [wallet, team, logs] = await Promise.all([
      this.wallet(userId),
      supabase.from('referrals').select('id', { count: 'exact' }).eq('referrer_id', userId),
      supabase
        .from('activity_logs')
        .select('*')
        .eq('actor_id', userId)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);
    return {
      user,
      wallet,
      teamCount: team.count ?? 0,
      activity: (logs.data ?? []).map((l) => this.mapLog(l)),
    };
  };

  updateProfileName = async (fullName: string): Promise<void> => {
    const { error } = await supabase.rpc('update_own_profile', { p_full_name: fullName });
    if (error) throw mapError(error);
  };

  paymentMethods = async (): Promise<PaymentMethod[]> => {
    const { data, error } = await supabase
      .from('payment_methods')
      .select('*')
      .order('key');
    if (error) throw mapError(error);
    return (data ?? []).map((m) => ({
      key: m.key,
      label: m.label,
      number: m.number ?? '',
      instructions: m.instructions ?? '',
      active: Boolean(m.active),
    }));
  };

  settings = async (): Promise<PlatformSettings> => {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'app')
      .maybeSingle();
    if (error) throw mapError(error);
    const v = (data?.value ?? {}) as any;
    return {
      minDeposit: Number(v.minDeposit ?? 1000),
      minWithdrawal: Number(v.minWithdrawal ?? 1000),
      supportPhone: v.supportPhone ?? '',
      maintenance: Boolean(v.maintenance ?? false),
      maintenanceMessage: v.maintenanceMessage ?? '',
    };
  };

  private mapLog(row: any): ActivityLog {
    return {
      id: String(row.id),
      actorId: row.actor_id,
      actorName: row.actor_name ?? 'Sistema',
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      details:
        typeof row.details === 'string' ? row.details : JSON.stringify(row.details ?? {}),
      createdAt: row.created_at,
    };
  }

  admin: AdminApi = {
    stats: async (): Promise<AdminStats> => {
      const { data, error } = await supabase.rpc('get_admin_stats');
      if (error) throw mapError(error);
      return data as unknown as AdminStats;
    },

    users: async (query: string, p: number): Promise<Paginated<AdminUserRow>> => {
      const { data, error } = await supabase.rpc('admin_list_users', {
        p_query: query,
        p_page: p,
        p_page_size: PAGE_SIZE,
      });
      if (error) throw mapError(error);
      const raw = (data ?? {}) as any;
      return paginate(raw.items ?? [], Number(raw.total ?? 0), p);
    },

    setUserStatus: async (userId: string, status: 'active' | 'blocked'): Promise<void> => {
      const { error } = await supabase.rpc('admin_set_user_status', {
        p_user_id: userId,
        p_status: status,
      });
      if (error) throw mapError(error);
    },

    resetUserPassword: async (userId: string, newPassword: string): Promise<void> => {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) throw new Error('Sessão expirada.');
      const { data, error } = await supabase.functions.invoke('admin-reset-password', {
        body: { userId, newPassword },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (error) {
        throw new Error(await functionError(error));
      }
      if (data?.error) {
        throw new Error(data.error);
      }
    },

    deposits: async (status: string, p: number): Promise<Paginated<Deposit>> => {
      const from = (p - 1) * PAGE_SIZE;
      let query = supabase
        .from('deposits')
        .select('*, profiles!deposits_user_id_fkey(full_name, phone)', { count: 'exact' })
        .order('created_at', { ascending: false });
      if (status) query = query.eq('status', status);
      const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw mapError(error);
      return paginate((data ?? []).map((r) => this.mapDeposit(r)), count ?? 0, p);
    },

    approveDeposit: async (id: string): Promise<void> => {
      const { error } = await supabase.rpc('approve_deposit', { p_deposit_id: id });
      if (error) throw mapError(error);
    },

    rejectDeposit: async (id: string, reason: string): Promise<void> => {
      const { error } = await supabase.rpc('reject_deposit', {
        p_deposit_id: id,
        p_reason: reason,
      });
      if (error) throw mapError(error);
    },

    withdrawals: async (status: string, p: number): Promise<Paginated<Withdrawal>> => {
      const from = (p - 1) * PAGE_SIZE;
      let query = supabase
        .from('withdrawals')
        .select('*, profiles!withdrawals_user_id_fkey(full_name, phone)', { count: 'exact' })
        .order('created_at', { ascending: false });
      if (status) query = query.eq('status', status);
      const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw mapError(error);
      return paginate((data ?? []).map((r) => this.mapWithdrawal(r)), count ?? 0, p);
    },

    approveWithdrawal: async (id: string): Promise<void> => {
      const { error } = await supabase.rpc('approve_withdrawal', { p_withdrawal_id: id });
      if (error) throw mapError(error);
    },

    rejectWithdrawal: async (id: string, reason: string): Promise<void> => {
      const { error } = await supabase.rpc('reject_withdrawal', {
        p_withdrawal_id: id,
        p_reason: reason,
      });
      if (error) throw mapError(error);
    },

    markWithdrawalPaid: async (id: string): Promise<void> => {
      const { error } = await supabase.rpc('mark_withdrawal_paid', {
        p_withdrawal_id: id,
      });
      if (error) throw mapError(error);
    },

    investments: async (): Promise<Investment[]> => {
      const { data, error } = await supabase
        .from('investments')
        .select('*, profiles!investments_user_id_fkey(full_name, phone)')
        .order('created_at', { ascending: false });
      if (error) throw mapError(error);
      return (data ?? []).map((r) => this.mapInvestment(r));
    },

    completeInvestment: async (id: string, _earnings?: number): Promise<void> => {
      void _earnings;
      const { error } = await supabase.rpc('admin_complete_investment', {
        p_investment_id: id,
      });
      if (error) throw mapError(error);
    },

    plans: async (): Promise<InvestmentPlan[]> => {
      const { data, error } = await supabase
        .from('investment_plans')
        .select('*')
        .order('entry_amount', { ascending: true });
      if (error) throw mapError(error);
      return (data ?? []).map((r) => this.mapPlan(r));
    },

    createPlan: async (plan): Promise<InvestmentPlan> => {
      const { data, error } = await supabase
        .from('investment_plans')
        .insert({
          name: plan.name,
          entry_amount: plan.entryAmount,
          duration_days: plan.durationDays,
          terms: plan.terms,
          expected_return_pct: plan.expectedReturnPct,
          start_date: plan.startDate,
          end_date: plan.endDate,
          category: plan.category ?? 'long_term',
          total_payout_amount: plan.totalPayoutAmount ?? null,
          required_vip_level: plan.requiredVipLevel ?? (plan.category === 'short_term' ? 1 : 0),
          status: plan.status ?? 'draft',
        })
        .select('*')
        .single();
      if (error) throw mapError(error);
      return this.mapPlan(data);
    },

    updatePlan: async (id: string, patch: Partial<InvestmentPlan>): Promise<InvestmentPlan> => {
      const { data, error } = await supabase
        .from('investment_plans')
        .update({
          ...(patch.name !== undefined && { name: patch.name }),
          ...(patch.entryAmount !== undefined && { entry_amount: patch.entryAmount }),
          ...(patch.durationDays !== undefined && { duration_days: patch.durationDays }),
          ...(patch.terms !== undefined && { terms: patch.terms }),
          ...(patch.expectedReturnPct !== undefined && {
            expected_return_pct: patch.expectedReturnPct,
          }),
          ...(patch.startDate !== undefined && { start_date: patch.startDate }),
          ...(patch.endDate !== undefined && { end_date: patch.endDate }),
          ...(patch.category !== undefined && { category: patch.category }),
          ...(patch.totalPayoutAmount !== undefined && {
            total_payout_amount: patch.totalPayoutAmount,
          }),
          ...(patch.requiredVipLevel !== undefined && {
            required_vip_level: patch.requiredVipLevel,
          }),
          ...(patch.status !== undefined && { status: patch.status }),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw mapError(error);
      return this.mapPlan(data);
    },

    setPlanStatus: async (id: string, status: InvestmentPlan['status']): Promise<InvestmentPlan> => {
      const { data, error } = await supabase
        .from('investment_plans')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw mapError(error);
      return this.mapPlan(data);
    },

    paymentMethods: async (): Promise<PaymentMethod[]> => this.paymentMethods(),

    updatePaymentMethod: async (
      key: PaymentMethodKey,
      patch: Partial<PaymentMethod>,
    ): Promise<PaymentMethod> => {
      const { data, error } = await supabase
        .from('payment_methods')
        .update({
          ...(patch.label !== undefined && { label: patch.label }),
          ...(patch.number !== undefined && { number: patch.number }),
          ...(patch.instructions !== undefined && { instructions: patch.instructions }),
          ...(patch.active !== undefined && { active: patch.active }),
          updated_at: new Date().toISOString(),
        })
        .eq('key', key)
        .select()
        .single();
      if (error) throw mapError(error);
      return {
        key: data.key,
        label: data.label,
        number: data.number ?? '',
        instructions: data.instructions ?? '',
        active: Boolean(data.active),
      };
    },

    updateSettings: async (patch: Partial<PlatformSettings>): Promise<PlatformSettings> => {
      const current = await this.settings();
      const next = { ...current, ...patch };
      const { error } = await supabase
        .from('platform_settings')
        .upsert({ key: 'app', value: next, updated_at: new Date().toISOString() });
      if (error) throw mapError(error);
      return next;
    },

    logs: async (p: number): Promise<Paginated<ActivityLog>> => {
      const from = (p - 1) * 30;
      const { data, error, count } = await supabase
        .from('activity_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, from + 29);
      if (error) throw mapError(error);
      return {
        ...paginate((data ?? []).map((l) => this.mapLog(l)), count ?? 0, p),
        pageSize: 30,
        totalPages: Math.max(1, Math.ceil((count ?? 0) / 30)),
      };
    },

    receiptUrl: async (depositId: string): Promise<string | null> => {
      const { data: deposit, error } = await supabase
        .from('deposits')
        .select('receipt_path')
        .eq('id', depositId)
        .maybeSingle();
      if (error) throw mapError(error);
      if (!deposit?.receipt_path) return null;
      const { data } = await supabase
        .storage
        .from('receipts')
        .createSignedUrl(deposit.receipt_path, 120);
      return data?.signedUrl ?? null;
    },
  };
}

export const supabaseApi: ApiService = new SupabaseApi();
