import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CalendarDays,
  Crown,
  Info,
  Layers,
  LockKeyhole,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Badge, StatusBadge, VipBadge } from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { PageLoader } from '../components/ui/Spinner';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { Investment, InvestmentPlan, PlanCategory, UserVipStatus } from '../lib/types';
import { formatKz, pct } from '../lib/format';
import {
  MAX_VIP_LEVEL,
  calculateDailyProfit,
  calculateLiveAccruedProfit,
  calculateVipLevelFromCount,
  countLongTermInvestments,
  formatKzLive,
  formatPlanDuration,
  getInvestmentDurationDays,
  getPlanRequiredVip,
  getTotalPayout,
} from '../lib/vip';

type MyInvestmentsTab = 'participations' | 'daily_gains';

export default function InvestmentsPage() {
  const toast = useToast();
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [vip, setVip] = useState<UserVipStatus | null>(null);
  const [available, setAvailable] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PlanCategory>('long_term');
  const [myTab, setMyTab] = useState<MyInvestmentsTab>('participations');
  const [selected, setSelected] = useState<InvestmentPlan | null>(null);
  const [investing, setInvesting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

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

  // Actualiza os ganhos diários em tempo real a cada segundo
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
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
  const vipPlans = useMemo(
    () => plans.filter((p) => p.category === 'short_term'),
    [plans],
  );

  const fallbackLongTermCount = useMemo(
    () => countLongTermInvestments(investments, plans),
    [investments, plans],
  );

  const longTermCount = vip?.longTermInvestmentsCount ?? fallbackLongTermCount;
  const vipLevel = vip?.currentVipLevel ?? calculateVipLevelFromCount(fallbackLongTermCount);
  const vipUnlocked = vipLevel >= 1;

  const displayedPlans = activeTab === 'long_term' ? longTermPlans : vipPlans;

  // Totais ao vivo para a aba "Ganhos Diários"
  const liveEntries = useMemo(() => {
    return investments.map((inv) => {
      const plan = plans.find((p) => p.id === inv.planId) ?? null;
      const live = calculateLiveAccruedProfit(inv, plan, nowMs);
      return { inv, plan, live };
    });
  }, [investments, plans, nowMs]);

  const totalLiveAccrued = useMemo(
    () => liveEntries.reduce((sum, item) => sum + (item.live?.accrued ?? 0), 0),
    [liveEntries],
  );
  const totalDailyRate = useMemo(
    () =>
      liveEntries.reduce(
        (sum, item) => sum + (item.inv.status === 'active' ? (item.live?.dailyProfit ?? 0) : 0),
        0,
      ),
    [liveEntries],
  );

  if (loading) return <PageLoader label="A carregar planos…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Crescimento"
        title="Investimentos"
        description="Consulte os planos de longo prazo e os planos VIP, acompanhe o seu nível e veja os ganhos diários a subir."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="card flex items-center gap-2.5 border-violet-500/30 bg-violet-500/10 px-4 py-2.5">
              <Crown className="h-4 w-4 text-amber-300" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-violet-300/80">Nível VIP</p>
                <p className="text-sm font-semibold text-white">
                  VIP {vipLevel}
                  <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                    ({longTermCount}/{MAX_VIP_LEVEL})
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
              {vipUnlocked ? (
                <Crown className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <LockKeyhole className="h-3.5 w-3.5 text-amber-400" />
              )}
              VIP (24h ou 3 dias)
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px]">
                {vipPlans.length}
              </span>
            </button>
          </div>
        </div>

        {activeTab === 'short_term' && !vipUnlocked && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3.5 text-xs text-amber-100">
            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-200">Planos VIP bloqueados</p>
              <p className="mt-0.5 text-amber-100/80">
                Cada investimento de longo prazo soma +1 ao seu nível VIP. Faça pelo menos
                <strong> 1 investimento de longo prazo</strong> para desbloquear o VIP 1, e 3 investimentos
                de longo prazo para o VIP 3, sucessivamente.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {displayedPlans.map((plan) => {
            const requiredVip = getPlanRequiredVip(plan);
            const isLocked = vipLevel < requiredVip;
            const canInvest = plan.status === 'active' && !isLocked;
            const totalPayout = getTotalPayout(
              plan.entryAmount,
              plan.totalPayoutAmount,
              plan.expectedReturnPct,
            );
            const dailyProfit = calculateDailyProfit(
              plan.entryAmount,
              totalPayout,
              plan.durationDays,
            );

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
                    <p className="mt-1 text-[11px] font-medium text-amber-300">
                      Requer VIP {requiredVip}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Faça {requiredVip} investimento{requiredVip === 1 ? '' : 's'} de longo prazo
                      para desbloquear (actual: VIP {vipLevel}).
                    </p>
                  </div>
                )}

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{plan.name}</h3>
                    {requiredVip > 0 && (
                      <VipBadge level={requiredVip} className="mt-1.5" />
                    )}
                  </div>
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
                      {plan.durationDays ? formatPlanDuration(plan.durationDays) : 'A configurar'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Ganho total</dt>
                    <dd className="text-right font-semibold text-emerald-300">
                      {totalPayout !== null
                        ? formatKz(totalPayout)
                        : plan.expectedReturnPct !== null
                          ? pct(plan.expectedReturnPct)
                          : 'Não definido'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Lucro Diário</dt>
                    <dd className="text-right font-semibold text-emerald-400">
                      {dailyProfit !== null ? `+${formatKz(dailyProfit)}` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Participações</dt>
                    <dd className="text-right font-medium text-slate-200">
                      {participationCount(plan.id)}
                    </dd>
                  </div>
                </dl>

                {plan.terms && (
                  <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-slate-500">{plan.terms}</p>
                )}

                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                  <CalendarDays className="h-3.5 w-3.5 text-violet-300" />
                  {plan.durationDays
                    ? `Início ao investir · ${formatPlanDuration(plan.durationDays)} depois.`
                    : 'Início ao investir · prazo a definir.'}
                </p>

                <div className="mt-5 flex-1" />
                <Button
                  variant={canInvest ? 'primary' : 'secondary'}
                  fullWidth
                  disabled={!canInvest}
                  icon={canInvest ? <TrendingUp className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}
                  onClick={() => setSelected(plan)}
                >
                  {isLocked ? `Requer VIP ${requiredVip}` : canInvest ? 'Investir' : 'Indisponível'}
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
                    : 'Sem planos VIP'
                }
                description="A administração ainda não configurou planos nesta categoria."
              />
            </div>
          )}
        </div>
      </div>

      {/* Secção das participações + Aba Ganhos Diários */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-white">As minhas participações</h2>
          <span className="text-xs text-slate-500">
            {investments.length} investimento{investments.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.06] bg-white/[0.03] p-1">
          <button
            type="button"
            onClick={() => setMyTab('participations')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              myTab === 'participations'
                ? 'bg-violet-500/20 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Participações
          </button>
          <button
            type="button"
            onClick={() => setMyTab('daily_gains')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              myTab === 'daily_gains'
                ? 'bg-emerald-500/20 text-emerald-200 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Ganhos Diários
          </button>
        </div>
      </div>

      {investments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Layers}
            title="Ainda sem investimentos"
            description="Quando investir num plano activo, a participação e os ganhos diários aparecerão aqui."
          />
        </div>
      ) : myTab === 'participations' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {investments.map((investment) => {
            const plan = plans.find((p) => p.id === investment.planId) ?? null;
            const durationDays = getInvestmentDurationDays(investment, plan);
            const totalPayout = getTotalPayout(
              investment.amount,
              investment.totalPayoutAmount ?? plan?.totalPayoutAmount ?? null,
              investment.expectedReturnPct ?? plan?.expectedReturnPct ?? null,
            );
            const dailyProfit = calculateDailyProfit(
              investment.amount,
              totalPayout,
              durationDays,
            );
            const count = participationCount(investment.planId);

            return (
              <div
                key={investment.id}
                className="card flex flex-col border-violet-500/20 p-6"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-white">{investment.planName}</h3>
                  <StatusBadge status={investment.status} />
                </div>

                <p className="mt-4 font-display text-3xl font-semibold text-white">
                  {formatKz(investment.amount)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Valor de entrada</p>

                <dl className="mt-5 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Prazo</dt>
                    <dd className="text-right font-medium text-slate-200">
                      {durationDays ? formatPlanDuration(durationDays) : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Ganho total</dt>
                    <dd className="text-right font-semibold text-emerald-300">
                      {totalPayout !== null
                        ? formatKz(totalPayout)
                        : investment.earnings !== null
                          ? formatKz(investment.amount + investment.earnings)
                          : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Lucro Diário</dt>
                    <dd className="text-right font-semibold text-emerald-400">
                      {dailyProfit !== null ? `+${formatKz(dailyProfit)}` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Participações</dt>
                    <dd className="text-right font-medium text-slate-200">{count}</dd>
                  </div>
                </dl>

                <p className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400">
                  <CalendarDays className="h-3.5 w-3.5 text-violet-300" />
                  {durationDays
                    ? `Início ao investir · ${formatPlanDuration(durationDays)} depois.`
                    : 'Início ao investir · prazo em curso.'}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Resumo ao vivo dos ganhos diários */}
          <div className="card border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-void-800 to-void-800 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  <p className="text-xs font-medium uppercase tracking-wider text-emerald-300">
                    Ganhos acumulados em tempo real
                  </p>
                </div>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums text-white sm:text-4xl">
                  +{formatKzLive(totalLiveAccrued)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-right">
                <p className="text-[10px] uppercase tracking-wider text-emerald-300/80">
                  Rendimento diário activo
                </p>
                <p className="mt-1 text-lg font-semibold text-emerald-300">
                  +{formatKz(totalDailyRate)} / dia
                </p>
              </div>
            </div>
          </div>

          {/* Lista por investimento com contador a subir */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {liveEntries.map(({ inv, live }) => (
              <div
                key={inv.id}
                className="card border-emerald-500/20 p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{inv.planName}</h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Entrada: {formatKz(inv.amount)}
                    </p>
                  </div>
                  <StatusBadge status={inv.status} />
                </div>

                {live ? (
                  <>
                    <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] uppercase tracking-wider text-emerald-300/80">
                          Ganho a subir
                        </span>
                        {inv.status === 'active' && (
                          <Badge tone="emerald" className="text-[10px]">
                            <Activity className="h-3 w-3 animate-pulse" />
                            Ao vivo
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-emerald-300">
                        +{formatKzLive(live.accrued)}
                      </p>
                    </div>

                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-1000"
                        style={{ width: `${Math.min(100, Math.max(0.5, live.progressPct))}%` }}
                      />
                    </div>

                    <dl className="mt-4 space-y-2 text-xs">
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Lucro Diário</dt>
                        <dd className="font-semibold text-emerald-400">
                          +{formatKz(live.dailyProfit)} / dia
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Ganho total previsto</dt>
                        <dd className="font-medium text-white">{formatKz(live.totalPayout)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Dia</dt>
                        <dd className="text-slate-300">
                          Dia {live.elapsedDays} de {live.durationDays}
                        </dd>
                      </div>
                    </dl>
                  </>
                ) : (
                  <p className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-slate-400">
                    Defina o prazo e o ganho total deste plano para calcular os ganhos diários em tempo real.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-slate-500">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
        <p>
          O sistema VIP é acumulativo: cada investimento de longo prazo soma +1 ao seu nível VIP
          (ex.: 1 investimento = VIP 1, 3 investimentos = VIP 3, até VIP {MAX_VIP_LEVEL}). Planos VIP
          exigem o nível configurado pela administração. Levantamentos estão disponíveis a partir do
          <strong className="text-slate-300"> VIP 2</strong>, das <strong className="text-slate-300">19:00 às 20:00</strong> (hora de Angola).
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
                  ? `Ganho total previsto: ${formatKz(selected.totalPayoutAmount)}. `
                  : ''
              }${
                selected.durationDays ? `O prazo é de ${formatPlanDuration(selected.durationDays)} a contar de hoje.` : ''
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
