import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  CheckCircle2,
  Clock,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import { useToast } from '../../context/ToastContext';
import { getApi } from '../../services/api';
import type { ActivityLog, AdminStats } from '../../lib/types';
import { formatDateTime, formatKz, formatKzCompact } from '../../lib/format';

export default function AdminDashboardPage() {
  const toast = useToast();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const api = await getApi();
        const [s, l] = await Promise.all([api.admin.stats(), api.admin.logs(1)]);
        if (active) {
          setStats(s);
          setLogs(l.items);
        }
      } catch (err) {
        toast.error('Não foi possível carregar o painel administrativo.', err instanceof Error ? err.message : undefined);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) return <PageLoader label="A carregar estatísticas…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Administração"
        title="Painel de controlo"
        description="Visão geral da plataforma, calculada a partir dos dados reais."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Total de utilizadores" value={stats?.totalUsers ?? 0} hint={`${stats?.activeUsers ?? 0} activos · ${stats?.blockedUsers ?? 0} bloqueados`} accent="violet" />
        <StatCard icon={Wallet} label="Depósitos aprovados" value={stats?.approvedDeposits ?? 0} hint={`${formatKz(stats?.approvedDepositsAmount ?? 0)} em volume`} accent="emerald" />
        <StatCard icon={Banknote} label="Volume movimentado" value={formatKzCompact(stats?.totalVolume ?? 0)} hint="Depósitos aprovados + levantamentos pagos" accent="cyan" />
        <StatCard icon={TrendingUp} label="Investido" value={formatKzCompact(stats?.totalInvested ?? 0)} hint={`${stats?.activeInvestments ?? 0} investimento(s) activo(s)`} accent="magenta" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Clock} label="Depósitos pendentes" value={stats?.pendingDeposits ?? 0} hint={formatKz(stats?.pendingDepositsAmount ?? 0)} accent="amber" />
        <StatCard icon={ArrowUpCircle} label="Levantamentos pendentes" value={stats?.pendingWithdrawals ?? 0} hint={formatKz(stats?.pendingWithdrawalsAmount ?? 0)} accent="amber" />
        <StatCard icon={CheckCircle2} label="Levantamentos pagos" value={formatKz(stats?.paidWithdrawalsAmount ?? 0)} hint="Total confirmado como pago" accent="emerald" />
        <StatCard icon={ShieldCheck} label="Confirmação humana" value="100%" hint="Nenhuma aprovação automática" accent="violet" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Link to="/admin/depositos" className="card card-hover flex items-center justify-between p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-300">
              <ArrowDownCircle className="h-5 w-5" />
            </span>
            <div>
              <p className="font-medium text-white">Validar depósitos</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stats?.pendingDeposits ?? 0} pedido(s) aguardando análise
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm">Abrir</Button>
        </Link>
        <Link to="/admin/levantamentos" className="card card-hover flex items-center justify-between p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/[0.08] text-rose-300">
              <ArrowUpCircle className="h-5 w-5" />
            </span>
            <div>
              <p className="font-medium text-white">Analisar levantamentos</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stats?.pendingWithdrawals ?? 0} pedido(s) pendente(s)
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm">Abrir</Button>
        </Link>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Actividade recente</h2>
            <Link to="/admin/configuracoes" className="text-xs font-medium text-violet-300 hover:text-violet-200">
              Ver registos
            </Link>
          </div>
          {logs.length === 0 ? (
            <EmptyState icon={Activity} title="Sem actividade" description="As operações administrativas aparecerão aqui." />
          ) : (
            <div className="space-y-4">
              {logs.slice(0, 8).map((log) => (
                <div key={log.id} className="flex items-start gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-200">{log.action.replace(/_/g, ' ')}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {log.actorName} · {log.details}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-600">{formatDateTime(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-6">
          <h2 className="text-sm font-semibold text-white">Atalhos</h2>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {[
              { to: '/admin/utilizadores', label: 'Utilizadores', icon: Users },
              { to: '/admin/depositos', label: 'Depósitos', icon: ArrowDownCircle },
              { to: '/admin/levantamentos', label: 'Levantamentos', icon: ArrowUpCircle },
              { to: '/admin/planos', label: 'Planos', icon: TrendingUp },
              { to: '/admin/configuracoes', label: 'Configurações', icon: ShieldCheck },
              { to: '/app', label: 'Plataforma', icon: Activity },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3 text-xs font-medium text-slate-300 transition hover:border-violet-500/30 hover:text-white"
              >
                <item.icon className="h-4 w-4 text-violet-300" />
                {item.label}
              </Link>
            ))}
          </div>
          <p className="mt-6 rounded-xl bg-white/[0.025] p-4 text-xs leading-relaxed text-slate-500">
            As operações financeiras só são executadas por funções seguras no servidor. O painel não
            permite edição directa de saldos.
          </p>
        </div>
      </div>
    </div>
  );
}
