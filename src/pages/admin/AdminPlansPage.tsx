import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Layers, Pencil, Plus, Power, TrendingUp } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import { useToast } from '../../context/ToastContext';
import { getApi } from '../../services/api';
import type { InvestmentPlan, PlanCategory, PlanStatus } from '../../lib/types';
import { formatKz } from '../../lib/format';

interface PlanForm {
  name: string;
  category: PlanCategory;
  entryAmount: string;
  durationDays: string;
  totalPayoutAmount: string;
  terms: string;
  status: PlanStatus;
}

const emptyForm: PlanForm = {
  name: '',
  category: 'long_term',
  entryAmount: '',
  durationDays: '31',
  totalPayoutAmount: '',
  terms: '',
  status: 'draft',
};

export default function AdminPlansPage() {
  const toast = useToast();
  const [plans, setPlans] = useState<InvestmentPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InvestmentPlan | null>(null);
  const [form, setForm] = useState<PlanForm>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [statusTarget, setStatusTarget] = useState<InvestmentPlan | null>(null);
  const [changingStatus, setChangingStatus] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const api = await getApi();
      setPlans(await api.admin.plans());
    } catch (err) {
      toast.error('Não foi possível carregar os planos.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (plan: InvestmentPlan) => {
    const category: PlanCategory = plan.category ?? 'long_term';
    setEditing(plan);
    setForm({
      name: plan.name,
      category,
      entryAmount: String(plan.entryAmount),
      durationDays:
        category === 'long_term'
          ? plan.durationDays === 91
            ? '91'
            : '31'
          : plan.durationDays === 7
            ? '7'
            : '3',
      totalPayoutAmount:
        plan.totalPayoutAmount !== null && plan.totalPayoutAmount !== undefined
          ? String(plan.totalPayoutAmount)
          : '',
      terms: plan.terms,
      status: plan.status,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleCategoryChange = (category: PlanCategory) => {
    setForm((f) => ({
      ...f,
      category,
      durationDays:
        category === 'long_term'
          ? f.durationDays === '91'
            ? '91'
            : '31'
          : f.durationDays === '7'
            ? '7'
            : '3',
    }));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setErrors({});
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = 'Informe o nome do plano.';
    }
    const entry = Number(form.entryAmount);
    if (!Number.isInteger(entry) || entry <= 0) {
      nextErrors.entryAmount = 'Valor de entrada inválido.';
    }
    const duration = Number(form.durationDays);
    if (form.category === 'long_term' && duration !== 31 && duration !== 91) {
      nextErrors.durationDays = 'Planos de longo prazo devem ter 31 ou 91 dias.';
    }
    if (form.category === 'short_term' && duration !== 3 && duration !== 7) {
      nextErrors.durationDays = 'Planos de curto prazo devem ter 3 ou 7 dias.';
    }
    const payout = form.totalPayoutAmount ? Number(form.totalPayoutAmount) : null;
    if (payout !== null && (!Number.isInteger(payout) || payout < entry)) {
      nextErrors.totalPayoutAmount = 'O retorno total deve ser maior ou igual ao valor de entrada.';
    }
    if (form.status === 'active') {
      if (!form.terms.trim()) nextErrors.terms = 'Defina as condições para activar.';
      if (payout === null || payout <= 0) {
        nextErrors.totalPayoutAmount = 'Defina o valor total de retorno para activar.';
      }
    }
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      const api = await getApi();
      const payload = {
        name: form.name.trim(),
        category: form.category,
        entryAmount: entry,
        durationDays: duration,
        totalPayoutAmount: payout,
        expectedReturnPct: null,
        startDate: null,
        endDate: null,
        terms: form.terms.trim(),
        status: form.status,
      };
      if (editing) {
        await api.admin.updatePlan(editing.id, payload);
        toast.success('Plano actualizado.');
      } else {
        await api.admin.createPlan(payload);
        toast.success('Plano criado.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error('Não foi possível guardar o plano.', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async () => {
    if (!statusTarget) return;
    setChangingStatus(true);
    try {
      const api = await getApi();
      const next = statusTarget.status === 'active' ? 'inactive' : 'active';
      await api.admin.setPlanStatus(statusTarget.id, next);
      toast.success(next === 'active' ? 'Plano activado.' : 'Plano desactivado.');
      setStatusTarget(null);
      await load();
    } catch (err) {
      toast.error('Não foi possível alterar o estado.', err instanceof Error ? err.message : undefined);
    } finally {
      setChangingStatus(false);
    }
  };

  const previewEntry = Number(form.entryAmount) || 0;
  const previewPayout = Number(form.totalPayoutAmount) || 0;
  const previewProfit = previewPayout > 0 && previewEntry > 0 ? previewPayout - previewEntry : null;

  if (loading) return <PageLoader label="A carregar planos…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Gestão"
        title="Planos de investimento"
        description="Configure planos de longo prazo (31 ou 91 dias) e curto prazo (3 ou 7 dias) com retorno total fixo. As datas são calculadas dinamicamente ao investir."
        action={
          <Button onClick={openNew} icon={<Plus className="h-4 w-4" />}>
            Novo plano
          </Button>
        }
      />

      {plans.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Layers}
            title="Sem planos configurados"
            description="Crie o primeiro plano de investimento."
            action={<Button onClick={openNew}>Criar plano</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const categoryLabel =
              plan.category === 'short_term' ? 'Curto Prazo' : 'Longo Prazo';
            const hasPayout =
              plan.totalPayoutAmount !== null && plan.totalPayoutAmount !== undefined;
            const profit = hasPayout
              ? (plan.totalPayoutAmount as number) - plan.entryAmount
              : null;

            return (
              <div
                key={plan.id}
                className={`card flex flex-col p-5 ${plan.status === 'active' ? 'border-violet-500/25' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="mb-1 inline-block rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300">
                      {categoryLabel}
                    </span>
                    <h3 className="text-base font-semibold text-white">{plan.name}</h3>
                    <p className="mt-1 text-xl font-semibold text-white">
                      {formatKz(plan.entryAmount)}
                    </p>
                  </div>
                  <StatusBadge status={plan.status} />
                </div>
                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Duração</dt>
                    <dd className="text-slate-200">
                      {plan.durationDays ? `${plan.durationDays} dias` : 'Não definida'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Retorno total fixo</dt>
                    <dd className="font-medium text-emerald-300">
                      {hasPayout ? formatKz(plan.totalPayoutAmount as number) : 'Não definido'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Lucro automático</dt>
                    <dd className="font-medium text-emerald-400">
                      {profit !== null && profit >= 0 ? `+${formatKz(profit)}` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Datas</dt>
                    <dd className="text-slate-400">Dinâmicas ao investir</dd>
                  </div>
                </dl>
                <p className="mt-3 line-clamp-3 flex-1 text-xs leading-relaxed text-slate-500">
                  {plan.terms || 'Sem condições definidas.'}
                </p>
                <div className="mt-4 flex gap-2 border-t border-white/[0.05] pt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => openEdit(plan)}
                    icon={<Pencil className="h-3.5 w-3.5" />}
                  >
                    Editar
                  </Button>
                  <Button
                    variant={plan.status === 'active' ? 'ghost' : 'primary'}
                    size="sm"
                    onClick={() => setStatusTarget(plan)}
                    icon={<Power className="h-3.5 w-3.5" />}
                  >
                    {plan.status === 'active' ? 'Desactivar' : 'Activar'}
                  </Button>
                </div>
                {plan.status !== 'active' && (
                  <p className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-600">
                    <CalendarDays className="h-3 w-3" />
                    Requer retorno total e condições para activação.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-slate-500">
        <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
        <p>
          O lucro de cada investimento é calculado automaticamente como{' '}
          <strong>Retorno Total − Valor de Entrada</strong> no momento em que o administrador conclui a participação.
        </p>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? 'Editar plano' : 'Novo plano de investimento'}
        description="Defina a categoria, o valor de entrada e o retorno total fixo. As datas começam automaticamente quando o utilizador investe."
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={save} loading={saving}>
              {editing ? 'Guardar alterações' : 'Criar plano'}
            </Button>
          </div>
        }
      >
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <Input
              label="Nome do plano"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              error={errors.name}
              placeholder="Ex.: Plano VIP 1"
              autoFocus
            />
          </div>

          <Select
            label="Categoria"
            value={form.category}
            onChange={(e) => handleCategoryChange(e.target.value as PlanCategory)}
          >
            <option value="long_term">Longo Prazo (31 ou 91 dias)</option>
            <option value="short_term">Curto Prazo (3 ou 7 dias)</option>
          </Select>

          {form.category === 'long_term' ? (
            <Select
              label="Duração (dias)"
              value={form.durationDays}
              onChange={(e) => setForm((f) => ({ ...f, durationDays: e.target.value }))}
              error={errors.durationDays}
            >
              <option value="31">31 dias</option>
              <option value="91">91 dias</option>
            </Select>
          ) : (
            <Select
              label="Duração (dias)"
              value={form.durationDays}
              onChange={(e) => setForm((f) => ({ ...f, durationDays: e.target.value }))}
              error={errors.durationDays}
            >
              <option value="3">3 dias</option>
              <option value="7">7 dias</option>
            </Select>
          )}

          <Input
            label="Valor de entrada (Kz)"
            inputMode="numeric"
            value={form.entryAmount}
            onChange={(e) =>
              setForm((f) => ({ ...f, entryAmount: e.target.value.replace(/[^\d]/g, '') }))
            }
            error={errors.entryAmount}
            placeholder="5000"
          />

          <Input
            label="Retorno total a receber (Kz)"
            inputMode="numeric"
            value={form.totalPayoutAmount}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                totalPayoutAmount: e.target.value.replace(/[^\d]/g, ''),
              }))
            }
            error={errors.totalPayoutAmount}
            placeholder="7500"
            hint={
              previewProfit !== null && previewProfit >= 0
                ? `Lucro automático: +${formatKz(previewProfit)}`
                : 'Valor total (capital + lucro) pago no final.'
            }
          />

          <div className="sm:col-span-2">
            <Select
              label="Estado"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PlanStatus }))}
            >
              <option value="draft">Rascunho</option>
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
            </Select>
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="planTerms">
              Condições
            </label>
            <textarea
              id="planTerms"
              rows={4}
              value={form.terms}
              onChange={(e) => setForm((f) => ({ ...f, terms: e.target.value }))}
              className={`input resize-none ${errors.terms ? 'input-error' : ''}`}
              placeholder="Descreva as condições do plano, regras de participação e eventuais riscos."
            />
            {errors.terms && <p className="mt-1 text-xs font-medium text-rose-400">{errors.terms}</p>}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => {
          if (!changingStatus) setStatusTarget(null);
        }}
        title={statusTarget?.status === 'active' ? 'Desactivar plano' : 'Activar plano'}
        description={
          statusTarget
            ? statusTarget.status === 'active'
              ? `O plano ${statusTarget.name} deixará de aceitar novos investimentos.`
              : `Activar o plano ${statusTarget.name} para novos investimentos?`
            : ''
        }
        confirmLabel={statusTarget?.status === 'active' ? 'Desactivar' : 'Activar'}
        tone={statusTarget?.status === 'active' ? 'danger' : 'success'}
        loading={changingStatus}
        onConfirm={toggleStatus}
      />
    </div>
  );
}
