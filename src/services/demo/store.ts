/* ============================================================
 * KAPITAL — Camada de demonstração (localStorage)
 *
 * Reproduz as regras de negócio do backend Supabase: operações
 * atómicas, validações de saldo, idempotência, prevenção de
 * comprovativos duplicados e auditoria. Nunca é usada em produção
 * quando VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY existem.
 * ============================================================ */

import type {
  ActivityLog,
  AdminStats,
  AdminUserRow,
  AuthUser,
  DashboardData,
  Deposit,
  Investment,
  InvestmentPlan,
  PaymentMethod,
  PaymentMethodKey,
  PlatformSettings,
  ProfileData,
  TeamData,
  TeamMember,
  Transaction,
  UserVipStatus,
  Wallet,
  Withdrawal,
} from '../../lib/types';
import { uid } from '../../lib/format';
import {
  WITHDRAWAL_MIN_VIP,
  calculateVipLevelFromCount,
  getPlanRequiredVip,
  isWithinWithdrawalWindow,
} from '../../lib/vip';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface DemoUser extends AuthUser {
  passwordHash: string;
  passwordSalt: string;
}

interface ReferralRow {
  id: string;
  referrerId: string;
  referredId: string;
  createdAt: string;
}

interface SessionRow {
  userId: string;
  expiresAt: number;
}

interface AttemptRow {
  count: number;
  lockedUntil: number;
}

export interface DemoDB {
  version: number;
  users: DemoUser[];
  wallets: Record<string, Wallet>;
  deposits: Deposit[];
  withdrawals: Withdrawal[];
  plans: InvestmentPlan[];
  investments: Investment[];
  transactions: Transaction[];
  referrals: ReferralRow[];
  logs: ActivityLog[];
  methods: PaymentMethod[];
  settings: PlatformSettings;
  sessions: Record<string, SessionRow>;
  attempts: Record<string, AttemptRow>;
}

const DB_KEY = 'kapital.demo.v1';
export const DEMO_ADMIN_PHONE = '900000000';
export const DEMO_ADMIN_PASSWORD = 'Kapital@2026';

const memoryStorage: StorageLike = (() => {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
})();

function getStorage(): StorageLike {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return memoryStorage;
}

export async function pbkdf2(
  password: string,
  salt: string,
  iterations = 120_000,
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashFile(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateReferralCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function isoNow(): string {
  return new Date().toISOString();
}

function freshWallet(): Wallet {
  return {
    available: 0,
    invested: 0,
    pendingWithdrawal: 0,
    totalEarned: 0,
    totalDeposited: 0,
    totalWithdrawn: 0,
  };
}

function defaultMethods(): PaymentMethod[] {
  return [
    {
      key: 'multicaixa',
      label: 'Multicaixa Express',
      number: '922343453',
      instructions:
        'Abra a aplicação Multicaixa Express, escolha transferência e envie para o número indicado. Guarde o comprovativo.',
      active: true,
    },
    {
      key: 'paypay',
      label: 'PayPay',
      number: '958747761',
      instructions:
        'Envie o valor através da carteira PayPay para o número indicado e anexe o comprovativo.',
      active: true,
    },
    {
      key: 'unitel',
      label: 'Unitel Money',
      number: '',
      instructions: 'Método ainda não configurado pela administração.',
      active: false,
    },
    {
      key: 'iban',
      label: 'IBAN',
      number: '',
      instructions: 'Dados bancários ainda não configurados pela administração.',
      active: false,
    },
  ];
}

function defaultPlans(): InvestmentPlan[] {
  const now = isoNow();
  const plans: Array<[string, number]> = [
    ['Plano 1', 5_000],
    ['Plano 2', 8_000],
    ['Plano 3', 50_000],
    ['Plano 4', 100_000],
  ];
  return plans.map(([name, entryAmount]) => ({
    id: uid('plan'),
    name,
    entryAmount,
    durationDays: null,
    terms:
      'Condições, prazo e eventual rendimento ainda não definidos pela administração. Nenhum rendimento é garantido.',
    expectedReturnPct: null,
    startDate: null,
    endDate: null,
    status: 'draft' as const,
    createdAt: now,
    updatedAt: now,
  }));
}

function defaultSettings(): PlatformSettings {
  return {
    minDeposit: 1_000,
    minWithdrawal: 1_000,
    supportPhone: '',
    maintenance: false,
    maintenanceMessage: '',
  };
}

export class DemoStore {
  private storage: StorageLike;
  private db!: DemoDB;
  private initPromise: Promise<void> | null = null;

  constructor(storage: StorageLike = getStorage()) {
    this.storage = storage;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    const raw = this.storage.getItem(DB_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DemoDB;
        if (parsed.version === 1 && Array.isArray(parsed.users)) {
          this.db = parsed;
          return;
        }
      } catch {
        /* base corrompida: reconstruir */
      }
    }
    await this.seed();
  }

  private async seed(): Promise<void> {
    const now = isoNow();
    const salt = uid('salt');
    const admin: DemoUser = {
      id: 'demo-admin',
      fullName: 'Administrador KAPITAL',
      phone: DEMO_ADMIN_PHONE,
      role: 'admin',
      status: 'active',
      referralCode: 'KAPITAL1',
      referredBy: null,
      createdAt: now,
      passwordHash: await pbkdf2(DEMO_ADMIN_PASSWORD, salt),
      passwordSalt: salt,
    };
    this.db = {
      version: 1,
      users: [admin],
      wallets: { [admin.id]: freshWallet() },
      deposits: [],
      withdrawals: [],
      plans: defaultPlans(),
      investments: [],
      transactions: [],
      referrals: [],
      logs: [
        {
          id: uid('log'),
          actorId: admin.id,
          actorName: admin.fullName,
          action: 'SEED',
          entityType: 'system',
          entityId: null,
          details: 'Base de demonstração inicializada sem dados financeiros.',
          createdAt: now,
        },
      ],
      methods: defaultMethods(),
      settings: defaultSettings(),
      sessions: {},
      attempts: {},
    };
    this.persist();
  }

  reset(): void {
    this.storage.removeItem(DB_KEY);
    this.initPromise = null;
  }

  private persist(): void {
    this.storage.setItem(DB_KEY, JSON.stringify(this.db));
  }

  private log(
    actorId: string | null,
    actorName: string,
    action: string,
    entityType: string | null = null,
    entityId: string | null = null,
    details = '',
  ): void {
    this.db.logs.unshift({
      id: uid('log'),
      actorId,
      actorName,
      action,
      entityType,
      entityId,
      details,
      createdAt: isoNow(),
    });
    if (this.db.logs.length > 400) this.db.logs.length = 400;
  }

  /* ----------------------------- Autenticação ----------------------------- */

  async signUp(input: {
    fullName: string;
    phone: string;
    password: string;
    referralCode?: string;
  }): Promise<AuthUser> {
    await this.init();
    const phone = input.phone.replace(/\D/g, '').slice(-9);
    if (this.db.users.some((u) => u.phone === phone)) {
      throw new Error('Já existe uma conta com este número de telefone.');
    }
    let referredBy: string | null = null;
    const code = input.referralCode?.trim().toUpperCase() ?? '';
    if (code) {
      const referrer = this.db.users.find((u) => u.referralCode === code);
      if (!referrer) throw new Error('Código de referência não encontrado.');
      if (referrer.phone === phone) {
        throw new Error('Não é possível usar o próprio código de referência.');
      }
      referredBy = referrer.id;
    }
    const salt = uid('salt');
    const user: DemoUser = {
      id: uid('user'),
      fullName: input.fullName.trim(),
      phone,
      role: 'user',
      status: 'active',
      referralCode: this.uniqueReferralCode(),
      referredBy,
      createdAt: isoNow(),
      passwordHash: await pbkdf2(input.password, salt),
      passwordSalt: salt,
    };
    this.db.users.push(user);
    this.db.wallets[user.id] = freshWallet();
    if (referredBy) {
      this.db.referrals.push({
        id: uid('ref'),
        referrerId: referredBy,
        referredId: user.id,
        createdAt: isoNow(),
      });
      const referrer = this.db.users.find((u) => u.id === referredBy);
      if (referrer) {
        this.log(user.id, user.fullName, 'REFERRAL_LINKED', 'referral', user.id, `Convidado por ${referrer.fullName} (${code}).`);
      }
    }
    this.log(user.id, user.fullName, 'USER_REGISTERED', 'user', user.id, 'Conta criada.');
    this.persist();
    return this.publicUser(user);
  }

  private uniqueReferralCode(): string {
    for (let i = 0; i < 20; i += 1) {
      const code = generateReferralCode();
      if (!this.db.users.some((u) => u.referralCode === code)) return code;
    }
    return `K${Date.now().toString(36).toUpperCase()}`.slice(0, 10);
  }

  async signIn(
    phone: string,
    password: string,
    remember: boolean,
  ): Promise<{ user: AuthUser; token: string }> {
    await this.init();
    const digits = phone.replace(/\D/g, '').slice(-9);
    const attempt = this.db.attempts[digits] ?? { count: 0, lockedUntil: 0 };
    if (attempt.lockedUntil > Date.now()) {
      const minutes = Math.ceil((attempt.lockedUntil - Date.now()) / 60_000);
      throw new Error(`Conta temporariamente bloqueada. Tente novamente em ${minutes} min.`);
    }
    const user = this.db.users.find((u) => u.phone === digits);
    const fail = (): never => {
      const nextCount = attempt.count + 1;
      this.db.attempts[digits] = {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? Date.now() + 5 * 60_000 : attempt.lockedUntil,
      };
      this.persist();
      throw new Error('Telefone ou palavra-passe incorrectos.');
    };
    if (!user) return fail();
    const hash = await pbkdf2(password, user.passwordSalt);
    if (hash !== user.passwordHash) return fail();
    if (user.status === 'blocked') {
      throw new Error('Esta conta está bloqueada. Contacte o suporte KAPITAL.');
    }
    this.db.attempts[digits] = { count: 0, lockedUntil: 0 };
    const token = `${uid('sess')}${Math.random().toString(36).slice(2)}`;
    this.db.sessions[token] = {
      userId: user.id,
      expiresAt: Date.now() + (remember ? 30 : 1) * 86_400_000,
    };
    this.log(user.id, user.fullName, 'LOGIN', 'session', user.id, remember ? 'Sessão persistente.' : 'Sessão de 24 horas.');
    this.persist();
    return { user: this.publicUser(user), token };
  }

  async signOut(token: string): Promise<void> {
    await this.init();
    delete this.db.sessions[token];
    this.persist();
  }

  async sessionUser(token: string | null): Promise<AuthUser | null> {
    await this.init();
    if (!token) return null;
    const session = this.db.sessions[token];
    if (!session) return null;
    if (session.expiresAt < Date.now()) {
      delete this.db.sessions[token];
      this.persist();
      return null;
    }
    const user = this.db.users.find((u) => u.id === session.userId);
    if (!user || user.status === 'blocked') return null;
    return this.publicUser(user);
  }

  async updatePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    await this.init();
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    const current = await pbkdf2(currentPassword, user.passwordSalt);
    if (current !== user.passwordHash) {
      throw new Error('A palavra-passe actual está incorrecta.');
    }
    const salt = uid('salt');
    user.passwordSalt = salt;
    user.passwordHash = await pbkdf2(newPassword, salt);
    this.log(userId, user.fullName, 'PASSWORD_CHANGED', 'user', userId, 'Palavra-passe alterada.');
    this.persist();
  }

  async adminResetPassword(userId: string, newPassword: string): Promise<void> {
    await this.init();
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    const salt = uid('salt');
    user.passwordSalt = salt;
    user.passwordHash = await pbkdf2(newPassword, salt);
    this.log('demo-admin', 'Administrador KAPITAL', 'PASSWORD_RESET', 'user', userId, 'Palavra-passe reposta pela administração.');
    this.persist();
  }

  private publicUser(user: DemoUser): AuthUser {
    const { passwordHash: _ph, passwordSalt: _ps, ...pub } = user;
    return pub;
  }

  /* ------------------------------ Consultas ------------------------------ */

  async updateProfileName(userId: string, fullName: string): Promise<void> {
    await this.init();
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    const clean = fullName.trim();
    if (clean.length < 3) throw new Error('Nome inválido.');
    user.fullName = clean;
    this.log(userId, clean, 'PROFILE_UPDATED', 'user', userId, 'Nome actualizado.');
    this.persist();
  }

  async getWallet(userId: string): Promise<Wallet> {
    await this.init();
    return { ...(this.db.wallets[userId] ?? freshWallet()) };
  }

  async listTransactions(
    userId: string,
    page = 1,
    pageSize = 20,
    filter?: { type?: string; direction?: string },
  ): Promise<{ items: Transaction[]; total: number }> {
    await this.init();
    const all = this.db.transactions
      .filter((t) => t.userId === userId)
      .filter((t) => !filter?.type || t.type === filter.type)
      .filter((t) => !filter?.direction || t.direction === filter.direction)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = (page - 1) * pageSize;
    return { items: all.slice(start, start + pageSize), total: all.length };
  }

  async dashboard(userId: string): Promise<DashboardData> {
    await this.init();
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    const wallet = await this.getWallet(userId);
    const { items } = await this.listTransactions(userId, 1, 5);
    const teamCount = this.db.referrals.filter((r) => r.referrerId === userId).length;
    const activeInvestments = this.db.investments.filter(
      (i) => i.userId === userId && i.status === 'active',
    ).length;
    return {
      user: this.publicUser(user),
      wallet,
      recentTransactions: items,
      teamCount,
      activeInvestments,
    };
  }

  async profile(userId: string): Promise<ProfileData> {
    await this.init();
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    const activity = this.db.logs
      .filter((l) => l.actorId === userId || l.entityId === userId)
      .slice(0, 20);
    return {
      user: this.publicUser(user),
      wallet: await this.getWallet(userId),
      teamCount: this.db.referrals.filter((r) => r.referrerId === userId).length,
      activity,
    };
  }

  /* ------------------------------- Depósitos ------------------------------ */

  async listDeposits(
    userId: string,
    page = 1,
    pageSize = 20,
  ): Promise<{ items: Deposit[]; total: number }> {
    await this.init();
    const all = this.db.deposits
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = (page - 1) * pageSize;
    return { items: all.slice(start, start + pageSize), total: all.length };
  }

  async createDeposit(
    userId: string,
    input: {
      amount: number;
      method: PaymentMethodKey;
      reference: string;
      receiptFile: File;
      idempotencyKey?: string;
    },
  ): Promise<Deposit> {
    await this.init();
    const user = this.activeUser(userId);
    const idempotencyKey = input.idempotencyKey ?? uid('idem');
    if (this.db.deposits.some((d) => d.idempotencyKey === idempotencyKey)) {
      throw new Error('Este pedido de depósito já foi registado.');
    }
    const method = this.db.methods.find((m) => m.key === input.method);
    if (!method || !method.active) {
      throw new Error('O método de pagamento seleccionado não está disponível.');
    }
    if (!Number.isInteger(input.amount) || input.amount < this.db.settings.minDeposit) {
      throw new Error(`O valor mínimo de depósito é ${this.db.settings.minDeposit.toLocaleString('pt-PT')} Kz.`);
    }
    if (input.amount > 100_000_000) {
      throw new Error('O valor do depósito excede o limite permitido.');
    }
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(input.receiptFile.type)) {
      throw new Error('Comprovativo inválido. Use imagem (JPG, PNG, WEBP) ou PDF.');
    }
    if (input.receiptFile.size > 4 * 1024 * 1024) {
      throw new Error('O comprovativo não pode exceder 4 MB.');
    }
    const hash = await hashFile(input.receiptFile);
    const duplicate = this.db.deposits.find(
      (d) => d.receiptHash === hash && d.status !== 'rejected',
    );
    if (duplicate) throw new Error('Este comprovativo já foi utilizado noutro pedido.');
    let receiptDataUrl: string | null = null;
    if (input.receiptFile.type !== 'application/pdf') {
      receiptDataUrl = await fileToDataUrl(input.receiptFile);
    }
    const deposit: Deposit = {
      id: uid('dep'),
      userId,
      amount: input.amount,
      method: input.method,
      status: 'pending',
      reference: input.reference.trim(),
      receiptDataUrl,
      receiptHash: hash,
      rejectionReason: null,
      reviewerId: null,
      idempotencyKey,
      createdAt: isoNow(),
      reviewedAt: null,
    };
    this.db.deposits.unshift(deposit);
    this.log(
      userId,
      user.fullName,
      'DEPOSIT_REQUESTED',
      'deposit',
      deposit.id,
      `${input.amount.toLocaleString('pt-PT')} Kz via ${method.label}.`,
    );
    this.persist();
    return deposit;
  }

  async approveDeposit(depositId: string, adminId: string): Promise<Deposit> {
    await this.init();
    this.assertAdmin(adminId);
    const deposit = this.db.deposits.find((d) => d.id === depositId);
    if (!deposit) throw new Error('Depósito não encontrado.');
    if (deposit.status !== 'pending') throw new Error('Este depósito já foi analisado.');
    if (deposit.receiptHash) {
      const duplicate = this.db.deposits.find(
        (d) =>
          d.id !== deposit.id &&
          d.receiptHash === deposit.receiptHash &&
          d.status === 'approved',
      );
      if (duplicate) throw new Error('Comprovativo duplicado: já aprovado noutro depósito.');
    }
    const wallet = this.db.wallets[deposit.userId] ?? freshWallet();
    wallet.available += deposit.amount;
    wallet.totalDeposited += deposit.amount;
    this.db.wallets[deposit.userId] = wallet;
    deposit.status = 'approved';
    deposit.reviewerId = adminId;
    deposit.reviewedAt = isoNow();
    this.db.transactions.unshift({
      id: uid('tx'),
      userId: deposit.userId,
      type: 'deposit',
      amount: deposit.amount,
      direction: 'credit',
      balanceAfter: wallet.available,
      description: `Depósito aprovado — ${this.methodLabel(deposit.method)}`,
      referenceId: deposit.id,
      createdAt: isoNow(),
    });
    this.log(
      adminId,
      'Administrador KAPITAL',
      'DEPOSIT_APPROVED',
      'deposit',
      deposit.id,
      `${deposit.amount.toLocaleString('pt-PT')} Kz creditados.`,
    );
    this.persist();
    return deposit;
  }

  async rejectDeposit(depositId: string, adminId: string, reason: string): Promise<Deposit> {
    await this.init();
    this.assertAdmin(adminId);
    const deposit = this.db.deposits.find((d) => d.id === depositId);
    if (!deposit) throw new Error('Depósito não encontrado.');
    if (deposit.status !== 'pending') throw new Error('Este depósito já foi analisado.');
    deposit.status = 'rejected';
    deposit.reviewerId = adminId;
    deposit.reviewedAt = isoNow();
    deposit.rejectionReason = reason.trim() || 'Comprovativo inválido.';
    this.log(
      adminId,
      'Administrador KAPITAL',
      'DEPOSIT_REJECTED',
      'deposit',
      deposit.id,
      deposit.rejectionReason,
    );
    this.persist();
    return deposit;
  }

  private methodLabel(key: PaymentMethodKey): string {
    return this.db.methods.find((m) => m.key === key)?.label ?? key;
  }

  /* ----------------------------- Levantamentos ---------------------------- */

  async listWithdrawals(
    userId: string,
    page = 1,
    pageSize = 20,
  ): Promise<{ items: Withdrawal[]; total: number }> {
    await this.init();
    const all = this.db.withdrawals
      .filter((w) => w.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = (page - 1) * pageSize;
    return { items: all.slice(start, start + pageSize), total: all.length };
  }

  async requestWithdrawal(
    userId: string,
    input: {
      amount: number;
      method: PaymentMethodKey;
      destination: string;
      idempotencyKey?: string;
    },
  ): Promise<Withdrawal> {
    await this.init();
    const user = this.activeUser(userId);
    const vipStatus = await this.getVipStatus(userId);
    if (vipStatus.currentVipLevel < WITHDRAWAL_MIN_VIP) {
      throw new Error(
        `Apenas utilizadores VIP ${WITHDRAWAL_MIN_VIP} ou superior podem solicitar levantamentos. Faça investimentos de longo prazo para subir o seu nível VIP (actual: VIP ${vipStatus.currentVipLevel}).`,
      );
    }
    if (!isWithinWithdrawalWindow()) {
      throw new Error('Os levantamentos estão disponíveis apenas das 19:00 às 20:00 (hora de Angola).');
    }
    const idempotencyKey = input.idempotencyKey ?? uid('idem');
    if (this.db.withdrawals.some((w) => w.idempotencyKey === idempotencyKey)) {
      throw new Error('Este pedido de levantamento já foi registado.');
    }
    const method = this.db.methods.find((m) => m.key === input.method);
    if (!method || !method.active) {
      throw new Error('O método de recebimento seleccionado não está disponível.');
    }
    if (!Number.isInteger(input.amount) || input.amount < this.db.settings.minWithdrawal) {
      throw new Error(`O valor mínimo de levantamento é ${this.db.settings.minWithdrawal.toLocaleString('pt-PT')} Kz.`);
    }
    const duplicate = this.db.withdrawals.find(
      (w) =>
        w.userId === userId &&
        w.status === 'pending' &&
        w.amount === input.amount &&
        w.method === input.method &&
        w.destination === input.destination.trim(),
    );
    if (duplicate) throw new Error('Já existe um pedido de levantamento idêntico em análise.');
    const wallet = this.db.wallets[userId] ?? freshWallet();
    if (wallet.available < input.amount) {
      throw new Error('Saldo disponível insuficiente para este levantamento.');
    }
    wallet.available -= input.amount;
    wallet.pendingWithdrawal += input.amount;
    this.db.wallets[userId] = wallet;
    const withdrawal: Withdrawal = {
      id: uid('wd'),
      userId,
      amount: input.amount,
      method: input.method,
      destination: input.destination.trim(),
      status: 'pending',
      rejectionReason: null,
      reviewerId: null,
      idempotencyKey,
      createdAt: isoNow(),
      reviewedAt: '',
      paidAt: null,
    };
    this.db.withdrawals.unshift(withdrawal);
    this.db.transactions.unshift({
      id: uid('tx'),
      userId,
      type: 'withdrawal',
      amount: input.amount,
      direction: 'debit',
      balanceAfter: wallet.available,
      description: `Pedido de levantamento — ${method.label}`,
      referenceId: withdrawal.id,
      createdAt: isoNow(),
    });
    this.log(
      userId,
      user.fullName,
      'WITHDRAWAL_REQUESTED',
      'withdrawal',
      withdrawal.id,
      `${input.amount.toLocaleString('pt-PT')} Kz para ${method.label}.`,
    );
    this.persist();
    return withdrawal;
  }

  async approveWithdrawal(withdrawalId: string, adminId: string): Promise<Withdrawal> {
    await this.init();
    this.assertAdmin(adminId);
    const w = this.db.withdrawals.find((x) => x.id === withdrawalId);
    if (!w) throw new Error('Levantamento não encontrado.');
    if (w.status !== 'pending') throw new Error('Este levantamento já foi analisado.');
    w.status = 'processing';
    w.reviewerId = adminId;
    w.reviewedAt = isoNow();
    this.log(adminId, 'Administrador KAPITAL', 'WITHDRAWAL_APPROVED', 'withdrawal', w.id, 'Enviado para processamento.');
    this.persist();
    return w;
  }

  async rejectWithdrawal(
    withdrawalId: string,
    adminId: string,
    reason: string,
  ): Promise<Withdrawal> {
    await this.init();
    this.assertAdmin(adminId);
    const w = this.db.withdrawals.find((x) => x.id === withdrawalId);
    if (!w) throw new Error('Levantamento não encontrado.');
    if (w.status !== 'pending') throw new Error('Este levantamento já foi analisado.');
    const wallet = this.db.wallets[w.userId] ?? freshWallet();
    wallet.available += w.amount;
    wallet.pendingWithdrawal = Math.max(0, wallet.pendingWithdrawal - w.amount);
    this.db.wallets[w.userId] = wallet;
    w.status = 'rejected';
    w.reviewerId = adminId;
    w.reviewedAt = isoNow();
    w.rejectionReason = reason.trim() || 'Não aprovado pela administração.';
    this.db.transactions.unshift({
      id: uid('tx'),
      userId: w.userId,
      type: 'withdrawal',
      amount: w.amount,
      direction: 'credit',
      balanceAfter: wallet.available,
      description: 'Levantamento rejeitado — valor devolvido ao saldo',
      referenceId: w.id,
      createdAt: isoNow(),
    });
    this.log(adminId, 'Administrador KAPITAL', 'WITHDRAWAL_REJECTED', 'withdrawal', w.id, w.rejectionReason);
    this.persist();
    return w;
  }

  async markWithdrawalPaid(withdrawalId: string, adminId: string): Promise<Withdrawal> {
    await this.init();
    this.assertAdmin(adminId);
    const w = this.db.withdrawals.find((x) => x.id === withdrawalId);
    if (!w) throw new Error('Levantamento não encontrado.');
    if (w.status !== 'processing') {
      throw new Error('Apenas levantamentos em processamento podem ser marcados como pagos.');
    }
    const wallet = this.db.wallets[w.userId] ?? freshWallet();
    wallet.pendingWithdrawal = Math.max(0, wallet.pendingWithdrawal - w.amount);
    wallet.totalWithdrawn += w.amount;
    this.db.wallets[w.userId] = wallet;
    w.status = 'paid';
    w.paidAt = isoNow();
    this.log(
      adminId,
      'Administrador KAPITAL',
      'WITHDRAWAL_PAID',
      'withdrawal',
      w.id,
      `${w.amount.toLocaleString('pt-PT')} Kz confirmados como pagos.`,
    );
    this.persist();
    return w;
  }

  /* -------------------------------- Planos -------------------------------- */

  async listPlans(): Promise<InvestmentPlan[]> {
    await this.init();
    return this.db.plans.map((p) => ({ ...p }));
  }

  async createPlan(
    adminId: string,
    plan: Omit<InvestmentPlan, 'id' | 'createdAt' | 'updatedAt' | 'status'> & {
      status?: InvestmentPlan['status'];
    },
  ): Promise<InvestmentPlan> {
    await this.init();
    this.assertAdmin(adminId);
    this.validatePlan(plan);
    const now = isoNow();
    const created: InvestmentPlan = {
      ...plan,
      status: plan.status ?? 'draft',
      id: uid('plan'),
      createdAt: now,
      updatedAt: now,
    };
    if (created.status === 'active') this.assertPlanActivatable(created);
    this.db.plans.unshift(created);
    this.log(adminId, 'Administrador KAPITAL', 'PLAN_CREATED', 'plan', created.id, created.name);
    this.persist();
    return created;
  }

  async updatePlan(
    adminId: string,
    planId: string,
    patch: Partial<InvestmentPlan>,
  ): Promise<InvestmentPlan> {
    await this.init();
    this.assertAdmin(adminId);
    const plan = this.db.plans.find((p) => p.id === planId);
    if (!plan) throw new Error('Plano não encontrado.');
    const next: InvestmentPlan = { ...plan, ...patch, id: plan.id, createdAt: plan.createdAt };
    this.validatePlan(next);
    if (next.status === 'active') this.assertPlanActivatable(next);
    next.updatedAt = isoNow();
    Object.assign(plan, next);
    this.log(adminId, 'Administrador KAPITAL', 'PLAN_UPDATED', 'plan', plan.id, plan.name);
    this.persist();
    return { ...plan };
  }

  async setPlanStatus(
    adminId: string,
    planId: string,
    status: InvestmentPlan['status'],
  ): Promise<InvestmentPlan> {
    await this.init();
    this.assertAdmin(adminId);
    const plan = this.db.plans.find((p) => p.id === planId);
    if (!plan) throw new Error('Plano não encontrado.');
    if (status === 'active') this.assertPlanActivatable(plan);
    plan.status = status;
    plan.updatedAt = isoNow();
    this.log(adminId, 'Administrador KAPITAL', 'PLAN_STATUS_CHANGED', 'plan', plan.id, `Estado: ${status}.`);
    this.persist();
    return { ...plan };
  }

  private assertPlanActivatable(plan: InvestmentPlan): void {
    if (!plan.durationDays || plan.durationDays <= 0) {
      throw new Error('Defina a duração do plano antes de o activar.');
    }
    if (!plan.terms.trim()) {
      throw new Error('Defina as condições do plano antes de o activar.');
    }
    if (
      (plan.totalPayoutAmount === null || plan.totalPayoutAmount === undefined) &&
      (!plan.startDate || !plan.endDate)
    ) {
      throw new Error('Defina o retorno total do plano antes de o activar.');
    }
    if (plan.startDate && plan.endDate && new Date(plan.endDate) < new Date(plan.startDate)) {
      throw new Error('A data de término não pode ser anterior à data de início.');
    }
  }

  private validatePlan(plan: Partial<InvestmentPlan>): void {
    if (!plan.name?.trim() || plan.name.trim().length < 2) {
      throw new Error('Informe um nome válido para o plano.');
    }
    if (!plan.entryAmount || plan.entryAmount <= 0 || !Number.isInteger(plan.entryAmount)) {
      throw new Error('O valor de entrada deve ser um valor inteiro positivo.');
    }
    if (plan.durationDays !== null && plan.durationDays !== undefined) {
      if (!Number.isInteger(plan.durationDays) || plan.durationDays <= 0) {
        throw new Error('A duração deve ser um número de dias positivo.');
      }
    }
    if (
      plan.expectedReturnPct !== null &&
      plan.expectedReturnPct !== undefined &&
      (!Number.isFinite(plan.expectedReturnPct) || plan.expectedReturnPct < 0 || plan.expectedReturnPct > 1000)
    ) {
      throw new Error('A taxa de rendimento configurada é inválida.');
    }
  }

  async getVipStatus(userId: string): Promise<UserVipStatus> {
    await this.init();
    const longTermInvestmentsCount = this.db.investments.filter((inv) => {
      if (inv.userId !== userId || inv.status === 'cancelled') return false;
      const plan = this.db.plans.find((p) => p.id === inv.planId);
      return (plan?.category ?? 'long_term') === 'long_term';
    }).length;
    const currentVipLevel = calculateVipLevelFromCount(longTermInvestmentsCount);
    return {
      userId,
      currentVipLevel,
      longTermInvestmentsCount,
      shortTermUnlocked: currentVipLevel >= 1,
    };
  }

  async invest(userId: string, planId: string): Promise<Investment> {
    await this.init();
    const user = this.activeUser(userId);
    const plan = this.db.plans.find((p) => p.id === planId);
    if (!plan) throw new Error('Plano não encontrado.');
    if (plan.status !== 'active') {
      throw new Error('Este plano não está disponível para investimento.');
    }
    const today = new Date().toISOString().slice(0, 10);
    if (plan.startDate && today < plan.startDate) throw new Error('Este plano ainda não iniciou.');
    if (plan.endDate && today > plan.endDate) throw new Error('Este plano já terminou.');

    const requiredVip = getPlanRequiredVip(plan);
    const vipStatus = await this.getVipStatus(userId);
    if (vipStatus.currentVipLevel < requiredVip) {
      throw new Error(
        `Este plano requer VIP ${requiredVip}. Faça ${requiredVip} investimento${requiredVip === 1 ? '' : 's'} de longo prazo para desbloquear (nível actual: VIP ${vipStatus.currentVipLevel}).`,
      );
    }

    if (
      this.db.investments.some(
        (i) => i.userId === userId && i.planId === planId && i.status === 'active',
      )
    ) {
      throw new Error('Já existe um investimento activo neste plano.');
    }
    const wallet = this.db.wallets[userId] ?? freshWallet();
    if (wallet.available < plan.entryAmount) {
      throw new Error('Saldo disponível insuficiente para este plano.');
    }
    wallet.available -= plan.entryAmount;
    wallet.invested += plan.entryAmount;
    this.db.wallets[userId] = wallet;
    const start = new Date();
    const end = plan.durationDays
      ? new Date(start.getTime() + plan.durationDays * 86_400_000).toISOString().slice(0, 10)
      : null;
    const investment: Investment = {
      id: uid('inv'),
      userId,
      planId,
      planName: plan.name,
      amount: plan.entryAmount,
      expectedReturnPct: plan.expectedReturnPct,
      startDate: start.toISOString().slice(0, 10),
      endDate: end,
      status: 'active',
      earnings: null,
      createdAt: isoNow(),
      completedAt: null,
      durationDays: plan.durationDays,
      totalPayoutAmount: plan.totalPayoutAmount ?? null,
    };
    this.db.investments.unshift(investment);
    this.db.transactions.unshift({
      id: uid('tx'),
      userId,
      type: 'investment',
      amount: plan.entryAmount,
      direction: 'debit',
      balanceAfter: wallet.available,
      description: `Investimento — ${plan.name}`,
      referenceId: investment.id,
      createdAt: isoNow(),
    });
    this.log(userId, user.fullName, 'INVESTMENT_CREATED', 'investment', investment.id, plan.name);
    this.persist();
    return investment;
  }

  async listInvestments(userId: string): Promise<Investment[]> {
    await this.init();
    return this.db.investments
      .filter((i) => i.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async completeInvestment(
    investmentId: string,
    adminId: string,
    earnings = 0,
  ): Promise<Investment> {
    await this.init();
    this.assertAdmin(adminId);
    const inv = this.db.investments.find((i) => i.id === investmentId);
    if (!inv) throw new Error('Investimento não encontrado.');
    if (inv.status !== 'active') throw new Error('Este investimento já foi concluído.');
    if (!Number.isInteger(earnings) || earnings < 0) {
      throw new Error('O rendimento creditado é inválido.');
    }
    const wallet = this.db.wallets[inv.userId] ?? freshWallet();
    wallet.invested = Math.max(0, wallet.invested - inv.amount);
    wallet.available += inv.amount + earnings;
    wallet.totalEarned += earnings;
    this.db.wallets[inv.userId] = wallet;
    inv.status = 'completed';
    inv.earnings = earnings;
    inv.completedAt = isoNow();
    this.db.transactions.unshift({
      id: uid('tx'),
      userId: inv.userId,
      type: 'investment_return',
      amount: inv.amount + earnings,
      direction: 'credit',
      balanceAfter: wallet.available,
      description:
        earnings > 0
          ? `Investimento concluído — capital + ${earnings.toLocaleString('pt-PT')} Kz de rendimento`
          : 'Investimento concluído — capital devolvido',
      referenceId: inv.id,
      createdAt: isoNow(),
    });
    this.log(
      adminId,
      'Administrador KAPITAL',
      'INVESTMENT_COMPLETED',
      'investment',
      inv.id,
      `Capital ${inv.amount}, rendimento ${earnings}.`,
    );
    this.persist();
    return inv;
  }

  /* -------------------------------- Equipa -------------------------------- */

  async team(userId: string): Promise<TeamData> {
    await this.init();
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    const referralRows = this.db.referrals.filter((r) => r.referrerId === userId);
    const members: TeamMember[] = referralRows
      .map((r) => {
        const member = this.db.users.find((u) => u.id === r.referredId);
        if (!member) return null;
        return {
          id: member.id,
          fullName: member.fullName,
          phone: member.phone,
          joinedAt: r.createdAt,
          investmentsCount: this.db.investments.filter((i) => i.userId === member.id).length,
        } satisfies TeamMember;
      })
      .filter((m): m is TeamMember => m !== null)
      .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
    const totalInvested = referralRows.reduce(
      (sum, r) => sum + (this.db.wallets[r.referredId]?.invested ?? 0),
      0,
    );
    const totalDeposited = referralRows.reduce(
      (sum, r) => sum + (this.db.wallets[r.referredId]?.totalDeposited ?? 0),
      0,
    );
    return {
      code: user.referralCode,
      link: `${typeof window !== 'undefined' ? window.location.origin : 'https://kapital.ao'}/registar?ref=${user.referralCode}`,
      members,
      stats: {
        totalMembers: members.length,
        activeMembers: members.filter((m) => m.investmentsCount > 0).length,
        totalInvested,
        totalDeposited,
      },
      history: members.map((m) => ({ id: m.id, name: m.fullName, joinedAt: m.joinedAt })),
    };
  }

  /* ------------------------------- Administração --------------------------- */

  private assertAdmin(adminId: string): void {
    const admin = this.db.users.find((u) => u.id === adminId);
    if (!admin || admin.role !== 'admin') throw new Error('Sem permissão administrativa.');
    if (admin.status !== 'active') throw new Error('Conta administrativa bloqueada.');
  }

  private activeUser(userId: string): DemoUser {
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    if (user.status !== 'active') throw new Error('Conta bloqueada. Contacte o suporte.');
    return user;
  }

  async adminStats(): Promise<AdminStats> {
    await this.init();
    const users = this.db.users.filter((u) => u.role !== 'admin');
    const approved = this.db.deposits.filter((d) => d.status === 'approved');
    const pendingDep = this.db.deposits.filter((d) => d.status === 'pending');
    const pendingWd = this.db.withdrawals.filter((w) => w.status === 'pending');
    const paidWd = this.db.withdrawals.filter((w) => w.status === 'paid');
    const activeInvestments = this.db.investments.filter((i) => i.status === 'active');
    return {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.status === 'active').length,
      blockedUsers: users.filter((u) => u.status === 'blocked').length,
      approvedDeposits: approved.length,
      approvedDepositsAmount: approved.reduce((s, d) => s + d.amount, 0),
      pendingDeposits: pendingDep.length,
      pendingDepositsAmount: pendingDep.reduce((s, d) => s + d.amount, 0),
      pendingWithdrawals: pendingWd.length,
      pendingWithdrawalsAmount: pendingWd.reduce((s, w) => s + w.amount, 0),
      paidWithdrawalsAmount: paidWd.reduce((s, w) => s + w.amount, 0),
      totalVolume:
        approved.reduce((s, d) => s + d.amount, 0) +
        paidWd.reduce((s, w) => s + w.amount, 0),
      activeInvestments: activeInvestments.length,
      totalInvested: activeInvestments.reduce((s, i) => s + i.amount, 0),
    };
  }

  async adminListUsers(
    query: string,
    page = 1,
    pageSize = 20,
  ): Promise<{ items: AdminUserRow[]; total: number }> {
    await this.init();
    const q = query.trim().toLowerCase();
    const all = this.db.users
      .filter((u) => u.role !== 'admin')
      .filter(
        (u) =>
          !q ||
          u.fullName.toLowerCase().includes(q) ||
          u.phone.includes(q) ||
          u.id.toLowerCase().includes(q) ||
          u.referralCode.toLowerCase().includes(q),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => {
        const wallet = this.db.wallets[u.id] ?? freshWallet();
        return {
          id: u.id,
          fullName: u.fullName,
          phone: u.phone,
          role: u.role,
          status: u.status,
          referralCode: u.referralCode,
          createdAt: u.createdAt,
          available: wallet.available,
          invested: wallet.invested,
        };
      });
    const start = (page - 1) * pageSize;
    return { items: all.slice(start, start + pageSize), total: all.length };
  }

  async adminSetUserStatus(
    adminId: string,
    userId: string,
    status: 'active' | 'blocked',
  ): Promise<void> {
    await this.init();
    this.assertAdmin(adminId);
    if (adminId === userId) throw new Error('Não pode bloquear a sua própria conta.');
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Utilizador não encontrado.');
    if (user.role === 'admin') throw new Error('Contas administrativas não podem ser alteradas aqui.');
    user.status = status;
    if (status === 'blocked') {
      Object.keys(this.db.sessions).forEach((token) => {
        if (this.db.sessions[token].userId === userId) delete this.db.sessions[token];
      });
    }
    this.log(adminId, 'Administrador KAPITAL', 'USER_STATUS_CHANGED', 'user', userId, `Estado: ${status}.`);
    this.persist();
  }

  async adminListDeposits(
    status: string,
    page = 1,
    pageSize = 20,
  ): Promise<{ items: Deposit[]; total: number }> {
    await this.init();
    const all = this.db.deposits
      .filter((d) => !status || d.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((d) => this.withUser(d));
    const start = (page - 1) * pageSize;
    return { items: all.slice(start, start + pageSize), total: all.length };
  }

  async adminListWithdrawals(
    status: string,
    page = 1,
    pageSize = 20,
  ): Promise<{ items: Withdrawal[]; total: number }> {
    await this.init();
    const all = this.db.withdrawals
      .filter((w) => !status || w.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((w) => this.withUser(w));
    const start = (page - 1) * pageSize;
    return { items: all.slice(start, start + pageSize), total: all.length };
  }

  async adminListInvestments(): Promise<Investment[]> {
    await this.init();
    return this.db.investments
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((i) => this.withUser(i));
  }

  private withUser<T extends { userId: string }>(row: T): T {
    const user = this.db.users.find((u) => u.id === row.userId);
    return { ...row, userName: user?.fullName ?? null, userPhone: user?.phone ?? null };
  }

  async listPaymentMethods(): Promise<PaymentMethod[]> {
    await this.init();
    return this.db.methods.map((m) => ({ ...m }));
  }

  async updatePaymentMethod(
    adminId: string,
    key: PaymentMethodKey,
    patch: Partial<PaymentMethod>,
  ): Promise<PaymentMethod> {
    await this.init();
    this.assertAdmin(adminId);
    const method = this.db.methods.find((m) => m.key === key);
    if (!method) throw new Error('Método de pagamento não encontrado.');
    if (patch.number !== undefined) {
      if (key !== 'iban' && patch.number && !/^9\d{8}$/.test(patch.number.replace(/\D/g, '').slice(-9))) {
        throw new Error('Informe um número angolano válido (9 dígitos).');
      }
      method.number = patch.number.trim();
    }
    if (patch.active !== undefined) {
      if (patch.active && !method.number.trim()) {
        throw new Error('Preencha o número de recebimento antes de activar o método.');
      }
      method.active = patch.active;
    }
    if (patch.instructions !== undefined) method.instructions = patch.instructions.trim();
    if (patch.label !== undefined && patch.label.trim()) method.label = patch.label.trim();
    this.log(adminId, 'Administrador KAPITAL', 'PAYMENT_METHOD_UPDATED', 'payment_method', key, `Activo: ${method.active}.`);
    this.persist();
    return { ...method };
  }

  async getSettings(): Promise<PlatformSettings> {
    await this.init();
    return { ...this.db.settings };
  }

  async updateSettings(
    adminId: string,
    patch: Partial<PlatformSettings>,
  ): Promise<PlatformSettings> {
    await this.init();
    this.assertAdmin(adminId);
    if (patch.minDeposit !== undefined && (!Number.isInteger(patch.minDeposit) || patch.minDeposit <= 0)) {
      throw new Error('O depósito mínimo é inválido.');
    }
    if (patch.minWithdrawal !== undefined && (!Number.isInteger(patch.minWithdrawal) || patch.minWithdrawal <= 0)) {
      throw new Error('O levantamento mínimo é inválido.');
    }
    Object.assign(this.db.settings, patch);
    this.log(adminId, 'Administrador KAPITAL', 'SETTINGS_UPDATED', 'platform_settings', null, 'Configurações actualizadas.');
    this.persist();
    return { ...this.db.settings };
  }

  async listLogs(page = 1, pageSize = 30): Promise<{ items: ActivityLog[]; total: number }> {
    await this.init();
    const start = (page - 1) * pageSize;
    return { items: this.db.logs.slice(start, start + pageSize), total: this.db.logs.length };
  }

  async getDepositReceipt(depositId: string, requesterId: string): Promise<Deposit> {
    await this.init();
    const deposit = this.db.deposits.find((d) => d.id === depositId);
    if (!deposit) throw new Error('Depósito não encontrado.');
    const requester = this.db.users.find((u) => u.id === requesterId);
    if (!requester) throw new Error('Sem permissão.');
    if (requester.role !== 'admin' && deposit.userId !== requesterId) {
      throw new Error('Sem permissão para consultar este comprovativo.');
    }
    return { ...deposit };
  }
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Não foi possível ler o comprovativo.'));
    reader.readAsDataURL(file);
  });
}

export const demoStore = new DemoStore();
