import { useEffect, useState, type FormEvent } from 'react';
import {
  CreditCard,
  History,
  Save,
  Settings as SettingsIcon,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/Badge';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import { useToast } from '../../context/ToastContext';
import { getApi } from '../../services/api';
import type { ActivityLog, PaymentMethod, PaymentMethodKey, PlatformSettings } from '../../lib/types';
import { formatDateTime } from '../../lib/format';

interface MethodDraft {
  label: string;
  number: string;
  instructions: string;
  active: boolean;
}

export default function AdminSettingsPage() {
  const toast = useToast();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [drafts, setDrafts] = useState<Record<string, MethodDraft>>({});
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [settingsForm, setSettingsForm] = useState({
    minDeposit: '',
    minWithdrawal: '',
    supportPhone: '',
    maintenance: false,
    maintenanceMessage: '',
  });
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [logPage, setLogPage] = useState(1);
  const [logTotal, setLogTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingMethod, setSavingMethod] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const api = await getApi();
      const [m, s, l] = await Promise.all([api.admin.paymentMethods(), api.settings(), api.admin.logs(logPage)]);
      setMethods(m);
      setDrafts(
        Object.fromEntries(
          m.map((method) => [
            method.key,
            {
              label: method.label,
              number: method.number,
              instructions: method.instructions,
              active: method.active,
            },
          ]),
        ),
      );
      setSettings(s);
      setSettingsForm({
        minDeposit: String(s.minDeposit),
        minWithdrawal: String(s.minWithdrawal),
        supportPhone: s.supportPhone,
        maintenance: s.maintenance,
        maintenanceMessage: s.maintenanceMessage,
      });
      setLogs(l.items);
      setLogTotal(l.total);
    } catch (err) {
      toast.error('Não foi possível carregar as configurações.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logPage]);

  const updateDraft = (key: string, patch: Partial<MethodDraft>) => {
    setDrafts((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  };

  const saveMethod = async (key: PaymentMethodKey) => {
    const draft = drafts[key];
    if (!draft) return;
    if (draft.active && !draft.number.trim() && key !== 'iban') {
      toast.error('Preencha o número de recebimento antes de activar.');
      return;
    }
    if (draft.active && key === 'iban' && draft.number.replace(/\s/g, '').length < 15) {
      toast.error('Informe um IBAN válido antes de activar.');
      return;
    }
    setSavingMethod(key);
    try {
      const api = await getApi();
      const updated = await api.admin.updatePaymentMethod(key, {
        label: draft.label,
        number: draft.number,
        instructions: draft.instructions,
        active: draft.active,
      });
      toast.success(`${updated.label} actualizado.`);
      await load();
    } catch (err) {
      toast.error('Não foi possível guardar o método.', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingMethod(null);
    }
  };

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    setSavingSettings(true);
    try {
      const api = await getApi();
      const next = await api.admin.updateSettings({
        minDeposit: Number(settingsForm.minDeposit),
        minWithdrawal: Number(settingsForm.minWithdrawal),
        supportPhone: settingsForm.supportPhone.trim(),
        maintenance: settingsForm.maintenance,
        maintenanceMessage: settingsForm.maintenanceMessage.trim(),
      });
      setSettings(next);
      toast.success('Configurações guardadas.');
    } catch (err) {
      toast.error('Não foi possível guardar as configurações.', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) return <PageLoader label="A carregar configurações…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Administração"
        title="Configurações"
        description="Métodos de pagamento, parâmetros da plataforma e registos de actividade."
      />

      <div className="space-y-6">
        <section>
          <div className="mb-3 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-violet-300" />
            <h2 className="text-sm font-semibold text-white">Métodos de pagamento</h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {methods.map((method) => {
              const draft = drafts[method.key] ?? {
                label: method.label,
                number: method.number,
                instructions: method.instructions,
                active: method.active,
              };
              return (
                <div key={method.key} className="card p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/[0.08] text-violet-200">
                        {method.key === 'iban' ? <ShieldAlert className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-white">{method.label}</p>
                        <p className="text-[10px] uppercase tracking-wider text-slate-500">{method.key}</p>
                      </div>
                    </div>
                    <StatusBadge status={draft.active ? 'active' : 'inactive'} />
                  </div>
                  <div className="mt-4 space-y-3">
                    <Input
                      label="Designação"
                      value={draft.label}
                      onChange={(e) => updateDraft(method.key, { label: e.target.value })}
                    />
                    <Input
                      label={method.key === 'iban' ? 'IBAN de recebimento' : 'Número de recebimento'}
                      value={draft.number}
                      onChange={(e) => updateDraft(method.key, { number: e.target.value })}
                      placeholder={method.key === 'iban' ? 'AO00 0000 0000 0000 0000 0000' : '922343453'}
                    />
                    <div>
                      <label className="label" htmlFor={`${method.key}-instructions`}>Instruções</label>
                      <textarea
                        id={`${method.key}-instructions`}
                        rows={3}
                        value={draft.instructions}
                        onChange={(e) => updateDraft(method.key, { instructions: e.target.value })}
                        className="input resize-none text-sm"
                      />
                    </div>
                    <label className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                      <span className="text-sm text-slate-300">Método activo</span>
                      <input
                        type="checkbox"
                        checked={draft.active}
                        onChange={(e) => updateDraft(method.key, { active: e.target.checked })}
                        className="h-5 w-5 accent-violet-500"
                      />
                    </label>
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void saveMethod(method.key)}
                        loading={savingMethod === method.key}
                        icon={<Save className="h-3.5 w-3.5" />}
                      >
                        Guardar método
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            Alterar números de recebimento afecta pagamentos reais. Confirme os dados antes de guardar. O
            Unitel Money e o IBAN permanecem desactivados até serem configurados.
          </p>
        </section>

        <section>
          <div className="mb-3 flex items-center gap-2">
            <SettingsIcon className="h-4 w-4 text-violet-300" />
            <h2 className="text-sm font-semibold text-white">Parâmetros da plataforma</h2>
          </div>
          <form onSubmit={saveSettings} className="card p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Depósito mínimo (Kz)"
                inputMode="numeric"
                value={settingsForm.minDeposit}
                onChange={(e) => setSettingsForm((f) => ({ ...f, minDeposit: e.target.value.replace(/[^\d]/g, '') }))}
              />
              <Input
                label="Levantamento mínimo (Kz)"
                inputMode="numeric"
                value={settingsForm.minWithdrawal}
                onChange={(e) => setSettingsForm((f) => ({ ...f, minWithdrawal: e.target.value.replace(/[^\d]/g, '') }))}
              />
              <Input
                label="Telefone de suporte"
                value={settingsForm.supportPhone}
                onChange={(e) => setSettingsForm((f) => ({ ...f, supportPhone: e.target.value }))}
                placeholder="A configurar"
              />
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">Modo de manutenção</p>
                  <p className="text-[11px] text-slate-500">Apresenta um aviso na plataforma.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.maintenance}
                  onChange={(e) => setSettingsForm((f) => ({ ...f, maintenance: e.target.checked }))}
                  className="h-5 w-5 accent-violet-500"
                />
              </div>
              {settingsForm.maintenance && (
                <div className="sm:col-span-2">
                  <Input
                    label="Mensagem de manutenção"
                    value={settingsForm.maintenanceMessage}
                    onChange={(e) => setSettingsForm((f) => ({ ...f, maintenanceMessage: e.target.value }))}
                    placeholder="Ex.: Manutenção programada até às 14h."
                  />
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <Button type="submit" size="sm" loading={savingSettings} icon={<Save className="h-3.5 w-3.5" />}>
                Guardar configurações
              </Button>
            </div>
          </form>
        </section>

        <section>
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-violet-300" />
            <h2 className="text-sm font-semibold text-white">Registos de actividade</h2>
          </div>
          <div className="card overflow-hidden">
            {logs.length === 0 ? (
              <EmptyState icon={History} title="Sem registos" description="As operações administrativas serão registadas aqui." />
            ) : (
              <div className="divide-y divide-white/[0.04]">
                {logs.map((log) => (
                  <div key={log.id} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-200">{log.action.replace(/_/g, ' ')}</p>
                      <p className="truncate text-xs text-slate-500">
                        {log.actorName} · {log.details || 'Sem detalhes'}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-600">{formatDateTime(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <Pagination page={logPage} totalPages={Math.max(1, Math.ceil(logTotal / 30))} total={logTotal} onChange={setLogPage} />
        </section>
      </div>
    </div>
  );
}
