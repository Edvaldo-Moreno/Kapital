import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock,
  Smartphone,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { StatusBadge } from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Pagination from '../components/ui/Pagination';
import { PageLoader } from '../components/ui/Spinner';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { Paginated, PaymentMethod, PlatformSettings, Withdrawal } from '../lib/types';
import { formatDateTime, formatKz, uid } from '../lib/format';
import { validateAmount, validateDestination } from '../lib/validation';

const METHOD_LABELS: Record<string, string> = {
  multicaixa: 'Multicaixa Express',
  paypay: 'PayPay',
  unitel: 'Unitel Money',
  iban: 'IBAN',
};

export default function WithdrawalsPage() {
  const toast = useToast();
  const [data, setData] = useState<Paginated<Withdrawal> | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState(0);
  const [pending, setPending] = useState(0);
  const [totalWithdrawn, setTotalWithdrawn] = useState(0);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('multicaixa');
  const [destination, setDestination] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKey = useRef(uid('wd'));

  const load = async (p: number) => {
    setLoading(true);
    try {
      const api = await getApi();
      const [list, profile, m, s] = await Promise.all([
        api.withdrawals.list(p),
        api.profile(),
        api.paymentMethods(),
        api.settings(),
      ]);
      setData(list);
      setAvailable(profile.wallet.available);
      setPending(profile.wallet.pendingWithdrawal);
      setTotalWithdrawn(profile.wallet.totalWithdrawn);
      setMethods(m);
      setSettings(s);
      if (!m.some((x) => x.key === method && x.active)) {
        setMethod(m.find((x) => x.active)?.key ?? 'multicaixa');
      }
    } catch (err) {
      toast.error('Não foi possível carregar os levantamentos.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const resetForm = () => {
    setAmount('');
    setDestination('');
    setConfirmed(false);
    setErrors({});
    setError('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrors({});
    setError('');
    const numeric = Number(amount.replace(/\s/g, ''));
    const check = validateAmount(numeric, settings?.minWithdrawal ?? 1000);
    if (!check.valid) {
      setErrors((e) => ({ ...e, amount: check.error! }));
      return;
    }
    if (numeric > available) {
      setErrors((e) => ({ ...e, amount: 'O valor excede o saldo disponível.' }));
      return;
    }
    const dest = validateDestination(method, destination);
    if (!dest.valid) {
      setErrors((e) => ({ ...e, destination: dest.error! }));
      return;
    }
    if (!confirmed) {
      setErrors((e) => ({ ...e, confirmed: 'Confirme os dados para continuar.' }));
      return;
    }
    setSubmitting(true);
    try {
      const api = await getApi();
      await api.withdrawals.create({
        amount: numeric,
        method: method as PaymentMethod['key'],
        destination: destination.trim(),
        idempotencyKey: idempotencyKey.current,
      });
      toast.success('Levantamento solicitado.', 'O valor foi reservado e está pendente de análise.');
      idempotencyKey.current = uid('wd');
      setModalOpen(false);
      resetForm();
      await load(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível solicitar o levantamento.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeMethods = methods.filter((m) => m.active);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Movimentos"
        title="Levantamentos"
        description="Solicite transferências para o seu método de recebimento e acompanhe o estado."
        action={
          <Button onClick={() => setModalOpen(true)} icon={<ArrowUpRight className="h-4 w-4" />}>
            Solicitar levantamento
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Saldo disponível', value: formatKz(available), icon: Wallet, tone: 'text-emerald-300' },
          { label: 'Em análise', value: formatKz(pending), icon: Clock, tone: 'text-amber-300' },
          { label: 'Total levantado', value: formatKz(totalWithdrawn), icon: CheckCircle2, tone: 'text-violet-300' },
        ].map((item) => (
          <div key={item.label} className="card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-400">{item.label}</p>
              <item.icon className={`h-4 w-4 ${item.tone}`} />
            </div>
            <p className="mt-2 text-xl font-semibold text-white">{item.value}</p>
          </div>
        ))}
      </div>

      {loading && !data ? (
        <div className="mt-5">
          <PageLoader label="A carregar levantamentos…" />
        </div>
      ) : data && data.items.length === 0 ? (
        <div className="card mt-5">
          <EmptyState
            icon={Banknote}
            title="Nenhum levantamento solicitado"
            description="Quando precisar de transferir o seu saldo, crie um pedido e acompanhe aqui."
            action={
              <Button onClick={() => setModalOpen(true)} icon={<ArrowUpRight className="h-4 w-4" />}>
                Solicitar agora
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-5 space-y-3">
            {data?.items.map((withdrawal) => (
              <div key={withdrawal.id} className="card card-hover p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/[0.08] text-rose-300">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-base font-semibold text-white">{formatKz(withdrawal.amount)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {METHOD_LABELS[withdrawal.method] ?? withdrawal.method} · {formatDateTime(withdrawal.createdAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={withdrawal.status} />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5" />
                    Destino: <span className="font-mono text-slate-300">{withdrawal.destination}</span>
                  </span>
                  <span>ID: <span className="font-mono">{withdrawal.id.slice(0, 8).toUpperCase()}</span></span>
                </div>
                {withdrawal.rejectionReason && (
                  <p className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-xs text-rose-200">
                    Motivo da rejeição: {withdrawal.rejectionReason}
                  </p>
                )}
                {withdrawal.status === 'processing' && (
                  <p className="mt-3 rounded-lg border border-cyan-500/20 bg-cyan-500/[0.06] px-3 py-2 text-xs text-cyan-200">
                    O pagamento está a ser processado pela administração.
                  </p>
                )}
                {withdrawal.status === 'paid' && (
                  <p className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-xs text-emerald-200">
                    Pagamento confirmado em {formatDateTime(withdrawal.paidAt)}.
                  </p>
                )}
              </div>
            ))}
          </div>
          {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!submitting) {
            setModalOpen(false);
            resetForm();
          }
        }}
        title="Solicitar levantamento"
        description={`Saldo disponível: ${formatKz(available)}`}
      >
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (
            <p className="rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3 text-sm text-rose-200" role="alert">
              {error}
            </p>
          )}
          <Input
            label="Valor do levantamento"
            name="wdAmount"
            inputMode="numeric"
            placeholder="5 000"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d\s]/g, ''))}
            rightSlot={<span className="font-semibold text-slate-400">Kz</span>}
            error={errors.amount}
            hint={`Mínimo: ${formatKz(settings?.minWithdrawal ?? 1000)}`}
            autoFocus
          />
          <Select label="Método de recebimento" name="wdMethod" value={method} onChange={(e) => setMethod(e.target.value)}>
            {activeMethods.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </Select>
          <Input
            label={method === 'iban' ? 'IBAN de destino' : 'Número de telefone de destino'}
            name="wdDestination"
            placeholder={method === 'iban' ? 'AO00 0000 0000 0000 0000 0000' : '922 343 453'}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            error={errors.destination}
          />
          <label className="flex items-start gap-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-violet-500"
            />
            <span>
              Confirmo que o valor e os dados de recebimento estão correctos. Entendo que o valor será
              reservado do saldo disponível até à análise.
            </span>
          </label>
          {errors.confirmed && <p className="text-xs font-medium text-rose-400">{errors.confirmed}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <Button
              variant="ghost"
              onClick={() => {
                setModalOpen(false);
                resetForm();
              }}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              Confirmar pedido
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
