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
import type { InvestmentPlan, PlanStatus } from '../../lib/types';
import { formatKz, pct } from '../../lib/format';

interface PlanForm {
  name: string;
  entryAmount: string;
  durationDays: string;
  expectedReturnPct: string;
  startDate: string;
  endDate: string;
  terms: string;
  status: PlanStatus;
}

const emptyForm: PlanForm = {
  name: '',
  entryAmount: '',
  durationDays: '',
  expectedReturnPct: '',
  startDate: '',
  endDate: '',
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
    setEditing(plan);
    setForm({
      name: plan.name,
      entryAmount: String(plan.entryAmount),
      durationDays: plan.durationDays ? String(plan.durationDays) : '',
      expectedReturnPct:
        plan.expectedReturnPct !== null ? String(plan.expectedReturnPct) : '',
      startDate: plan.startDate ?? '',
      endDate: plan.endDate ?? '',
      terms: plan.terms,
      status: plan.status,
    });
    setErrors({});
    setModalOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setErrors({});
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim() || form.name.trim().length < 2) nextErrors.name = 'Informe o nome do plano.';
    const entry = Number(form.entryAmount);
    if (!Number.isInteger(entry) || entry <= 0) nextErrors.entryAmount = 'Valor de entrada inválido.';
    if (form.durationDays && (!Number.isInteger(Number(form.durationDays)) || Number(form.durationDays) <= 0)) {
      nextErrors.durationDays = 'Duração inválida.';
    }
    if (form.expectedReturnPct && (!Number.isFinite(Number(form.expectedReturnPct)) || Number(form.expectedReturnPct) < 0)) {
      nextErrors.expectedReturnPct = 'Taxa inválida.';
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      nextErrors.endDate = 'A data de término não pode ser anterior ao início.';
    }
    if (form.status === 'active') {
      if (!form.durationDays) nextErrors.durationDays = 'Defina a duração para activar.';
      if (!form.terms.trim()) nextErrors.terms = 'Defina as condições para activar.';
      if (!form.startDate || !form.endDate) nextErrors.endDate = 'Defina as datas para activar.';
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
        entryAmount: entry,
        durationDays: form.durationDays ? Number(form.durationDays) : null,
        expectedReturnPct: form.expectedReturnPct ? Number(form.expectedReturnPct) : null,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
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

  if (loading) return <PageLoader label="A carregar planos…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Gestão"
        title="Planos de investimento"
        description="Configure valores, prazos e condições. Planos só podem ser activados quando completos."
        action={
          <Button onClick={openNew} icon={<Plus className="h-4 w-4" />}>
            Novo plano
          </Button>
        }
      />

      {plans.length === 0 ? (
        <div className="card">
          <EmptyState icon={Layers} title="Sem planos configurados" description="Crie o primeiro plano de investimento." action={<Button onClick={openNew}>Criar plano</Button>} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <div key={plan.id} className={`card flex flex-col p-5 ${plan.status === 'active' ? 'border-violet-500/25' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">{plan.name}</h3>
                  <p className="mt-1 text-xl font-semibold text-white">{formatKz(plan.entryAmount)}</p>
                </div>
                <StatusBadge status={plan.status} />
              </div>
              <dl className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Duração</dt>
                  <dd className="text-slate-200">{plan.durationDays ? `${plan.durationDays} dias` : 'Não definida'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Rendimento</dt>
                  <dd className="text-slate-200">{plan.expectedReturnPct !== null ? pct(plan.expectedReturnPct) : 'Não definido'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Início</dt>
                  <dd className="text-slate-200">{plan.startDate ?? '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Fim</dt>
                  <dd className="text-slate-200">{plan.endDate ?? '—'}</dd>
                </div>
              </dl>
              <p className="mt-3 line-clamp-3 flex-1 text-xs leading-relaxed text-slate-500">{plan.terms || 'Sem condições definidas.'}</p>
              <div className="mt-4 flex gap-2 border-t border-white/[0.05] pt-4">
                <Button variant="secondary" size="sm" fullWidth onClick={() => openEdit(plan)} icon={<Pencil className="h-3.5 w-3.5" />}>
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
                  Requer duração, condições e datas para activação.
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-slate-500">
        <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
        <p>
          Os campos de rendimento são opcionais. A KAPITAL não apresenta rendimentos como garantidos.
          Configure apenas taxas devidamente autorizadas e documentadas.
        </p>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? 'Editar plano' : 'Novo plano de investimento'}
        description="Os campos de duração, condições e datas são obrigatórios para activar o plano."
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
              placeholder="Ex.: Plano 1"
              autoFocus
            />
          </div>
          <Input
            label="Valor de entrada (Kz)"
            inputMode="numeric"
            value={form.entryAmount}
            onChange={(e) => setForm((f) => ({ ...f, entryAmount: e.target.value.replace(/[^\d]/g, '') }))}
            error={errors.entryAmount}
            placeholder="5000"
          />
          <Input
            label="Duração (dias)"
            inputMode="numeric"
            value={form.durationDays}
            onChange={(e) => setForm((f) => ({ ...f, durationDays: e.target.value.replace(/[^\d]/g, '') }))}
            error={errors.durationDays}
            placeholder="30"
          />
          <Input
            label="Rendimento previsto (% — opcional)"
            inputMode="decimal"
            value={form.expectedReturnPct}
            onChange={(e) => setForm((f) => ({ ...f, expectedReturnPct: e.target.value.replace(/[^0-9.,]/g, '') }))}
            error={errors.expectedReturnPct}
            hint="Apenas quando devidamente definido. Não é garantido."
          />
          <Select
            label="Estado"
            value={form.status}
            onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PlanStatus }))}
          >
            <option value="draft">Rascunho</option>
            <option value="active">Activo</option>
            <option value="inactive">Inactivo</option>
          </Select>
          <Input
            label="Data de início"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
          />
          <Input
            label="Data de término"
            type="date"
            value={form.endDate}
            onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
            error={errors.endDate}
          />
          <div className="sm:col-span-2">
            <label className="label" htmlFor="planTerms">Condições</label>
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
