import { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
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
import type { Investment, InvestmentPlan } from '../lib/types';
import { formatKz, formatDate, pct } from '../lib/format';

export default function InvestmentsPage() {
  const toast = useToast();
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [available, setAvailable] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<InvestmentPlan | null>(null);
  const [investing, setInvesting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const api = await getApi();
      const [p, i, profile] = await Promise.all([api.plans.list(), api.plans.investments(), api.profile()]);
      setPlans(p);
      setInvestments(i);
      setAvailable(profile.wallet.available);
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

  if (loading) return <PageLoader label="A carregar planos…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Crescimento"
        title="Investimentos"
        description="Consulte os planos disponíveis, as condições e as suas participações."
        action={
          <div className="card flex items-center gap-3 px-4 py-2.5">
            <Wallet className="h-4 w-4 text-emerald-300" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Disponível</p>
              <p className="text-sm font-semibold text-white">{formatKz(available)}</p>
            </div>
          </div>
        }
      />

      <div className="mb-8">
        <h2 className="mb-4 text-sm font-semibold text-white">Planos disponíveis</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const canInvest = plan.status === 'active';
            return (
              <div
                key={plan.id}
                className={`card flex flex-col p-6 ${plan.status === 'active' ? 'border-violet-500/25 shadow-glow-sm' : 'opacity-90'}`}
              >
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
                    <dt className="text-slate-500">Rendimento previsto</dt>
                    <dd className="text-right font-medium text-slate-200">
                      {plan.expectedReturnPct !== null ? pct(plan.expectedReturnPct) : 'Não definido'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Participações</dt>
                    <dd className="text-right font-medium text-slate-200">{participationCount(plan.id)}</dd>
                  </div>
                </dl>

                <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-slate-500">{plan.terms}</p>

                {plan.startDate && plan.endDate && (
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDate(plan.startDate)} — {formatDate(plan.endDate)}
                  </p>
                )}

                <div className="mt-5 flex-1" />
                <Button
                  variant={canInvest ? 'primary' : 'secondary'}
                  fullWidth
                  disabled={!canInvest}
                  icon={canInvest ? <TrendingUp className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}
                  onClick={() => setSelected(plan)}
                >
                  {canInvest ? 'Investir' : 'Indisponível'}
                </Button>
                {!canInvest && (
                  <p className="mt-2 text-center text-[10px] leading-relaxed text-slate-600">
                    {plan.status === 'draft' ? 'Aguarda configuração administrativa' : 'Plano inactivo'}
                  </p>
                )}
              </div>
            );
          })}
          {plans.length === 0 && (
            <div className="col-span-full card">
              <EmptyState icon={Layers} title="Sem planos disponíveis" description="A administração ainda não configurou planos de investimento." />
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
          Nenhum rendimento é garantido. Os valores de rendimento, quando existam, são definidos pela
          administração e ficam sujeitos às condições de cada plano. Investir envolve riscos.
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
                selected.durationDays ? `O prazo configurado é de ${selected.durationDays} dias.` : ''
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
