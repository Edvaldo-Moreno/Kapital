import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  TrendingUp,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import Button from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import { useToast } from '../../context/ToastContext';
import { getApi } from '../../services/api';
import type { Investment, InvestmentStatus } from '../../lib/types';
import { formatDate, formatKz, formatPhone } from '../../lib/format';

type StatusFilter = '' | InvestmentStatus;

const tabs: Array<{ value: StatusFilter; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'completed', label: 'Concluídos' },
  { value: 'cancelled', label: 'Cancelados' },
];

export default function AdminInvestmentsPage() {
  const toast = useToast();
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [query, setQuery] = useState('');
  const [completeTarget, setCompleteTarget] = useState<Investment | null>(null);
  const [processing, setProcessing] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const api = await getApi();
      const rows = await api.admin.investments();
      setInvestments(rows);
    } catch (err) {
      toast.error(
        'Não foi possível carregar os investimentos.',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const active = investments.filter((i) => i.status === 'active');
    const completed = investments.filter((i) => i.status === 'completed');
    const totalVolume = investments.reduce((sum, i) => sum + i.amount, 0);
    const activeVolume = active.reduce((sum, i) => sum + i.amount, 0);
    return {
      total: investments.length,
      activeCount: active.length,
      completedCount: completed.length,
      totalVolume,
      activeVolume,
    };
  }, [investments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return investments.filter((inv) => {
      if (statusFilter && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.planName.toLowerCase().includes(q) ||
        (inv.userName ?? '').toLowerCase().includes(q) ||
        (inv.userPhone ?? '').toLowerCase().includes(q) ||
        inv.id.toLowerCase().includes(q)
      );
    });
  }, [investments, statusFilter, query]);

  const handleComplete = async () => {
    if (!completeTarget) return;
    setProcessing(true);
    try {
      const api = await getApi();
      // O lucro é calculado automaticamente no servidor via total_payout_amount do plano
      await api.admin.completeInvestment(completeTarget.id);
      toast.success(
        'Investimento concluído.',
        'Capital e lucro calculados automaticamente e nível VIP actualizado.',
      );
      setCompleteTarget(null);
      await load();
    } catch (err) {
      toast.error(
        'Não foi possível concluir o investimento.',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <PageLoader label="A carregar investimentos…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Gestão"
        title="Investimentos"
        description="Acompanhe todos os investimentos dos utilizadores e conclua participações activas. O lucro é calculado automaticamente com base no retorno fixo do plano."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Clock}
          label="Activos"
          value={stats.activeCount}
          hint={`${formatKz(stats.activeVolume)} em curso`}
          accent="violet"
        />
        <StatCard
          icon={CheckCircle2}
          label="Concluídos"
          value={stats.completedCount}
          hint="Capital e lucro liquidados"
          accent="emerald"
        />
        <StatCard
          icon={Briefcase}
          label="Total"
          value={stats.total}
          hint="Todos os registos"
          accent="cyan"
        />
        <StatCard
          icon={TrendingUp}
          label="Volume total"
          value={formatKz(stats.totalVolume)}
          hint="Soma dos aportes"
          accent="magenta"
        />
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value || 'all'}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-violet-500/20 text-white border border-violet-500/30'
                    : 'bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar utilizador ou plano…"
            className="input pl-9 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Layers}
            title="Sem investimentos encontrados"
            description={
              investments.length === 0
                ? 'Ainda não existem investimentos registados na plataforma.'
                : 'Nenhum investimento corresponde ao filtro actual.'
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 font-medium">Utilizador</th>
                  <th className="px-4 py-3 font-medium">Plano</th>
                  <th className="px-4 py-3 font-medium">Valor</th>
                  <th className="px-4 py-3 font-medium">Período</th>
                  <th className="px-4 py-3 font-medium">Lucro</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 text-right font-medium">Acção</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-white">
                        {inv.userName ?? 'Utilizador'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inv.userPhone ? formatPhone(inv.userPhone) : inv.userId.slice(0, 8)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-200">{inv.planName}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-white">
                      {formatKz(inv.amount)}
                    </td>
                    <td className="px-4 py-3.5 text-slate-400">
                      <span>{formatDate(inv.startDate)}</span>
                      {inv.endDate && (
                        <span className="text-slate-500"> → {formatDate(inv.endDate)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {inv.earnings !== null ? (
                        <span className="font-medium text-emerald-300">
                          +{formatKz(inv.earnings)}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {inv.status === 'active' ? (
                        <Button
                          size="sm"
                          variant="primary"
                          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          onClick={() => setCompleteTarget(inv)}
                        >
                          Concluir
                        </Button>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {inv.completedAt ? formatDate(inv.completedAt) : 'Finalizado'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(completeTarget)}
        onClose={() => {
          if (!processing) setCompleteTarget(null);
        }}
        title="Concluir investimento"
        description={
          completeTarget
            ? `Confirma a conclusão do investimento de ${completeTarget.userName ?? 'utilizador'} no plano ${completeTarget.planName} (${formatKz(completeTarget.amount)})? O lucro será calculado automaticamente a partir do retorno fixo do plano e o nível VIP será actualizado.`
            : ''
        }
        confirmLabel="Concluir investimento"
        tone="success"
        loading={processing}
        onConfirm={handleComplete}
      />
    </div>
  );
}
