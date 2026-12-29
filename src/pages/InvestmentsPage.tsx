import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  LockKeyhole,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { PageLoader } from '../components/ui/Spinner';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { Investment, InvestmentPlan, PlanCategory, UserVipStatus } from '../lib/types';
import { formatKz, formatDate, pct } from '../lib/format';

export default function InvestmentsPage() {
  const toast = useToast();
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [vip, setVip] = useState<UserVipStatus | null>(null);
  const [available, setAvailable] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PlanCategory>('long_term');
  const [selected, setSelected] = useState<InvestmentPlan | null>(null);
  const [investing, setInvesting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const api = await getApi();
      const [p, i, profile, vipData] = await Promise.all([
        api.plans.list(),
        api.plans.investments(),
        api.profile(),
        api.vipStatus ? api.vipStatus().catch(() => null) : Promise.resolve(null),
      ]);
      setPlans(p);
      setInvestments(i);
      setAvailable(profile.wallet.available);
      setVip(vipData);
    } catch (err) {
      toast.error('Não foi possível carregar os investimentos.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const invest = async () => {
    if (!selected) return;
    setInvesting(true);
    try {
      const api = await getApi();
      await api.plans.invest(selected.id);
      toast.success('Investimento criado.', `${formatKz(selected.entryAmount)} aplicados no ${selected.name}.`);
      setSelected(null);
      await load();
    } catch (err) {
      toast.error('Não foi possível investir.', err instanceof Error ? err.message : undefined);
    } finally {
      setInvesting(false);
    }
  };

  const participationCount = (planId: string) =>
    investments.filter((i) => i.planId === planId).length;

  const longTermPlans = useMemo(
    () => plans.filter((p) => (p.category ?? 'long_term') === 'long_term'),
    [plans],
  );
  const shortTermPlans = useMemo(
    () => plans.filter((p) => p.category === 'short_term'),
    [plans],
  );

  // Fallback local se vipStatus ainda não existir (ex.: modo demo)
  const shortTermUnlocked = useMemo(() => {
    if (vip) return vip.shortTermUnlocked;
    return investments.some((inv) => {
      if (inv.status !== 'active') return false;
      const plan = plans.find((p) => p.id === inv.planId);
      return (plan?.category ?? 'long_term') === 'long_term';
    });
  }, [vip, investments, plans]);

  const vipLevel = vip?.currentVipLevel ?? 0;
  const completedLongTermCount = vip?.longTermInvestmentsCount ?? 0;

  const displayedPlans = activeTab === 'long_term' ? longTermPlans : shortTermPlans;

  if (loading) return <PageLoader label="A carregar planos…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Crescimento"
        title="Investimentos"
        description="Consulte os planos de longo e curto prazo, o seu nível VIP e as suas participações."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="card flex items-center gap-2.5 border-violet-500/30 bg-violet-500/10 px-4 py-2.5">
              <ShieldCheck className="h-4 w-4 text-violet-300" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-violet-300/80">Nível VIP</p>
                <p className="text-sm font-semibold text-white">
                  VIP {vipLevel}
                  <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                    ({completedLongTermCount}/10)
                  </span>
                </p>
              </div>
            </div>
            <div className="card flex items-center gap-3 px-4 py-2.5">
              <Wallet className="h-4 w-4 text-emerald-300" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Disponível</p>
                <p className="text-sm font-semibold text-white">{formatKz(available)}</p>
              </div>
            </div>
          </div>
        }
      />

      <div className="mb-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-white/[0.06] bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('long_term')}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition ${
                activeTab === 'long_term'
                  ? 'bg-violet-500/20 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Longo Prazo (31 ou 91 dias)
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px]">
                {longTermPlans.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('short_term')}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition ${
                activeTab === 'short_term'
                  ? 'bg-violet-500/20 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {shortTermUnlocked ? (
                <Clock className="h-3.5 w-3.5" />
              ) : (
                <LockKeyhole className="h-3.5 w-3.5 text-amber-400" />
              )}
              Curto Prazo (3 ou 7 dias)
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px]">
                {shortTermPlans.length}
              </span>
            </button>
          </div>
        </div>

        {activeTab === 'short_term' && !shortTermUnlocked && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3.5 text-xs text-amber-100">
            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-200">Planos de curto prazo bloqueados</p>
              <p className="mt-0.5 text-amber-100/80">
                Para desbloquear os planos de curto prazo (3 ou 7 dias), é necessário ter pelo menos
                <strong> 1 investimento de longo prazo activo</strong>. Invista num plano de longo prazo
                (31 ou 91 dias) para liberar esta secção automaticamente.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {displayedPlans.map((plan) => {
            const isShortTerm = plan.category === 'short_term';
            const isLocked = isShortTerm && !shortTermUnlocked;
            const canInvest = plan.status === 'active' && !isLocked;
            const hasFixedPayout =
              plan.totalPayoutAmount !== null && plan.totalPayoutAmount !== undefined;
            const profit = hasFixedPayout
              ? (plan.totalPayoutAmount as number) - plan.entryAmount
              : null;

            return (
              <div
                key={plan.id}
                className={`card relative flex flex-col overflow-hidden p-6 ${
                  plan.status === 'active' && !isLocked
                    ? 'border-violet-500/25 shadow-glow-sm'
                    : 'opacity-90'
                }`}
              >
                {isLocked && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-void-900/75 p-5 text-center backdrop-blur-[2px]">
                    <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/15">
                      <LockKeyhole className="h-5 w-5 text-amber-400" />
                    </div>
                    <p className="text-xs font-semibold text-white">Plano bloqueado</p>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Tenha 1 investimento de longo prazo activo para desbloquear.
                    </p>
                  </div>
                )}

                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-white">{plan.name}</h3>
                  <StatusBadge status={plan.status} />
                </div>
                <p className="mt-4 font-display text-3xl font-semibold text-white">
                  {formatKz(plan.entryAmount)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Valor de entrada</p>

                <dl className="mt-5 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Prazo</dt>
                    <dd className="text-right font-medium text-slate-200">
                      {plan.durationDays ? `${plan.durationDays} dias` : 'A configurar'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Retorno total</dt>
                    <dd className="text-right font-semibold text-emerald-300">
                      {hasFixedPayout
                        ? formatKz(plan.totalPayoutAmount as number)
                        : plan.expectedReturnPct !== null
                          ? pct(plan.expectedReturnPct)
                          : 'Não definido'}
                    </dd>
                  </div>
                  {profit !== null && profit >= 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Lucro estimado</dt>
                      <dd className="text-right font-medium text-emerald-400">
                        +{formatKz(profit)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Participações</dt>
                    <dd className="text-right font-medium text-slate-200">{participationCount(plan.id)}</dd>
                  </div>
                </dl>

                <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-slate-500">{plan.terms}</p>

                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                  <CalendarDays className="h-3.5 w-3.5 text-violet-300" />
                  {plan.durationDays
                    ? `Início ao investir · ${plan.durationDays} dias depois`
                    : 'Início ao investir · prazo a definir'}
                </p>

                <div className="mt-5 flex-1" />
                <Button
                  variant={canInvest ? 'primary' : 'secondary'}
                  fullWidth
                  disabled={!canInvest}
                  icon={canInvest ? <TrendingUp className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}
                  onClick={() => setSelected(plan)}
                >
                  {isLocked ? 'Bloqueado' : canInvest ? 'Investir' : 'Indisponível'}
                </Button>
                {!canInvest && !isLocked && (
                  <p className="mt-2 text-center text-[10px] leading-relaxed text-slate-600">
                    {plan.status === 'draft' ? 'Aguarda configuração administrativa' : 'Plano inactivo'}
                  </p>
                )}
              </div>
            );
          })}
          {displayedPlans.length === 0 && (
            <div className="col-span-full card">
              <EmptyState
                icon={Layers}
                title={
                  activeTab === 'long_term'
                    ? 'Sem planos de longo prazo'
                    : 'Sem planos de curto prazo'
                }
                description="A administração ainda não configurou planos nesta categoria."
              />
            </div>
          )}
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">As minhas participações</h2>
        <span className="text-xs text-slate-500">{investments.length} investimento{investments.length === 1 ? '' : 's'}</span>
      </div>
      {investments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Layers}
            title="Ainda sem investimentos"
            description="Quando investir num plano activo, a participação aparecerá aqui."
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {investments.map((investment) => {
            const progress = investmentProgress(investment);
            return (
              <div key={investment.id} className="card p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">{investment.planName}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Início {formatDate(investment.startDate)}
                      {investment.endDate && ` · Fim ${formatDate(investment.endDate)}`}
                    </p>
                  </div>
                  <StatusBadge status={investment.status} />
                </div>
                <p className="mt-4 text-xl font-semibold text-white">{formatKz(investment.amount)}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full ${
                      investment.status === 'completed' ? 'bg-emerald-400' : 'bg-brand-gradient'
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {investment.status === 'completed'
                      ? 'Concluído'
                      : investment.endDate
                        ? `Decorridos ${progress}% do prazo`
                        : 'Activo'}
                  </span>
                  {investment.earnings !== null && (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      +{formatKz(investment.earnings)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-slate-500">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
        <p>
          O nível VIP aumenta à medida que investimentos de longo prazo são concluídos (máximo VIP 10).
          Investimentos de curto prazo ficam disponíveis enquanto existir pelo menos 1 investimento de longo prazo activo.
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(selected)}
        onClose={() => {
          if (!investing) setSelected(null);
        }}
        title="Confirmar investimento"
        description={
          selected
            ? `Vai investir ${formatKz(selected.entryAmount)} no ${selected.name}. ${
                selected.totalPayoutAmount
                  ? `Retorno total previsto: ${formatKz(selected.totalPayoutAmount)}. `
                  : ''
              }${
                selected.durationDays ? `O prazo é de ${selected.durationDays} dias a contar de hoje.` : ''
              } Confirma a operação?`
            : ''
        }
        confirmLabel="Confirmar investimento"
        loading={investing}
        onConfirm={invest}
      />
    </div>
  );
}

function investmentProgress(investment: Investment): number {
  if (investment.status === 'completed') return 100;
  if (!investment.endDate) return 0;
  const start = new Date(investment.startDate).getTime();
  const end = new Date(investment.endDate).getTime();
  if (end <= start) return 100;
  const now = Date.now();
  return Math.min(100, Math.max(0, Math.round(((now - start) / (end - start)) * 100)));
}
