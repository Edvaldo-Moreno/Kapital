import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Copy,
  History,
  Layers,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
  Check,
} from 'lucide-react';
import { getApi } from '../services/api';
import type { DashboardData } from '../lib/types';
import { copyText } from '../lib/clipboard';
import { formatKz, formatKzCompact, formatPhone, initials } from '../lib/format';
import StatCard from '../components/ui/StatCard';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import TransactionRow from '../components/TransactionRow';
import { PageLoader } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

const quickActions = [
  { to: '/app/depositos/novo', label: 'Depositar', icon: ArrowDownCircle, primary: true },
  { to: '/app/investir', label: 'Investir', icon: TrendingUp },
  { to: '/app/levantamentos', label: 'Sacar', icon: ArrowUpCircle },
  { to: '/app/historico', label: 'Histórico', icon: History },
  { to: '/app/equipa', label: 'Equipa', icon: Users },
  { to: '/app/perfil', label: 'Perfil', icon: UserRound },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const api = await getApi();
        const result = await api.dashboard();
        if (active) setData(result);
      } catch (err) {
        toast.error('Não foi possível carregar o painel.', err instanceof Error ? err.message : undefined);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [toast]);

  const copyCode = async () => {
    if (!data) return;
    const ok = await copyText(data.user.referralCode);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast.success('Código de referência copiado.');
    } else {
      toast.error('Não foi possível copiar o código.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-40 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (!data || !user) return <PageLoader label="A preparar o painel…" />;

  const firstName = data.user.fullName.split(' ')[0];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{greeting()},</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
            {firstName}
          </h1>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
            {initials(data.user.fullName)}
          </span>
          <div className="hidden sm:block">
            <p className="text-xs font-medium text-white">{data.user.referralCode}</p>
            <p className="text-[10px] text-slate-500">{formatPhone(data.user.phone)}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        {/* Balance hero */}
        <div className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-700/45 via-void-700 to-void-800 p-6 shadow-glow sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-10 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/60">
                Saldo disponível
              </p>
              <p className="mt-3 font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                {formatKz(data.wallet.available)}
              </p>
              <p className="mt-2 text-xs text-white/55">
                Investido: {formatKz(data.wallet.invested)} · Pendente: {formatKz(data.wallet.pendingWithdrawal)}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5 sm:flex-col sm:items-stretch">
              <Link to="/app/depositos/novo" className="btn-primary px-4 py-2.5 text-sm">
                Depositar
              </Link>
              <Link to="/app/investir" className="btn-secondary px-4 py-2.5 text-sm">
                Investir
              </Link>
              <Link to="/app/levantamentos" className="btn-ghost px-4 py-2.5 text-sm">
                Sacar
              </Link>
            </div>
          </div>
          <div className="relative mt-7 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 sm:grid-cols-3">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-white/50">Rendimentos recebidos</p>
              <p className="mt-1 text-sm font-semibold text-white">{formatKz(data.wallet.totalEarned)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-white/50">Total depositado</p>
              <p className="mt-1 text-sm font-semibold text-white">{formatKz(data.wallet.totalDeposited)}</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[10px] uppercase tracking-widest text-white/50">Total levantado</p>
              <p className="mt-1 text-sm font-semibold text-white">{formatKz(data.wallet.totalWithdrawn)}</p>
            </div>
          </div>
        </div>

        {/* Account summary */}
        <div className="card flex flex-col p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Resumo da conta</h2>
            <Wallet className="h-4 w-4 text-violet-300" />
          </div>
          <div className="mt-5 flex-1 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Membros da equipa</span>
              <span className="text-sm font-medium text-white">{data.teamCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Investimentos activos</span>
              <span className="text-sm font-medium text-white">{data.activeInvestments}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Código de referência</span>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/20 bg-violet-500/[0.08] px-2 py-1 font-mono text-xs font-semibold text-violet-200 transition hover:bg-violet-500/[0.14]"
              >
                {data.user.referralCode}
                {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4">
            <p className="text-[11px] leading-relaxed text-slate-500">
              Os valores apresentados provêm da base de dados e reflectem operações confirmadas.
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Saldo disponível" value={formatKz(data.wallet.available)} accent="emerald" />
        <StatCard icon={Layers} label="Saldo investido" value={formatKz(data.wallet.invested)} accent="violet" />
        <StatCard icon={TrendingUp} label="Rendimentos recebidos" value={formatKz(data.wallet.totalEarned)} accent="cyan" />
        <StatCard icon={ArrowUpCircle} label="Total levantamentos" value={formatKz(data.wallet.totalWithdrawn)} accent="magenta" />
      </div>

      {/* Quick actions */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Acesso rápido</h2>
          <Link to="/app/historico" className="text-xs font-medium text-violet-300 hover:text-violet-200">
            Ver histórico completo
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              to={action.to}
              className={`card flex items-center gap-3 p-4 transition ${action.primary ? 'border-violet-500/30' : 'card-hover'}`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${action.primary ? 'bg-brand-gradient text-white' : 'border border-white/10 bg-white/[0.03] text-violet-200'}`}>
                <action.icon className="h-4 w-4" />
              </span>
              <span className="text-sm font-medium text-white">{action.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="card p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Últimas transações</h2>
          <span className="text-xs text-slate-500">{formatKzCompact(data.wallet.available)} disponíveis</span>
        </div>
        {data.recentTransactions.length === 0 ? (
          <EmptyState
            icon={History}
            title="Ainda sem transações"
            description="Os seus depósitos, investimentos e levantamentos aparecerão aqui."
            action={
              <Link to="/app/depositos/novo" className="btn-secondary px-4 py-2 text-xs">
                Fazer o primeiro depósito
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {data.recentTransactions.map((tx) => (
              <TransactionRow key={tx.id} transaction={tx} compact />
            ))}
          </div>
        )}
        {data.recentTransactions.length > 0 && (
          <div className="mt-4">
            <Link to="/app/historico" className="btn-ghost w-full px-4 py-2 text-xs">
              Ver todas as transações
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
