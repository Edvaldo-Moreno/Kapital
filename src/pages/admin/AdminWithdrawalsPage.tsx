import { useEffect, useState } from 'react';
import { Banknote, Check, SearchX, X } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/Spinner';
import { useToast } from '../../context/ToastContext';
import { getApi } from '../../services/api';
import type { Paginated, Withdrawal } from '../../lib/types';
import { formatDateTime, formatKz, formatPhone } from '../../lib/format';

const tabs = [
  { value: 'pending', label: 'Pendentes' },
  { value: 'processing', label: 'Em processamento' },
  { value: 'paid', label: 'Pagos' },
  { value: 'rejected', label: 'Rejeitados' },
  { value: '', label: 'Todos' },
];

const METHOD_LABELS: Record<string, string> = {
  multicaixa: 'Multicaixa Express',
  paypay: 'PayPay',
  unitel: 'Unitel Money',
  iban: 'IBAN',
};

export default function AdminWithdrawalsPage() {
  const toast = useToast();
  const [data, setData] = useState<Paginated<Withdrawal> | null>(null);
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [approveTarget, setApproveTarget] = useState<Withdrawal | null>(null);
  const [payTarget, setPayTarget] = useState<Withdrawal | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Withdrawal | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [processing, setProcessing] = useState(false);

  const load = async (p: number, filterStatus: string) => {
    setLoading(true);
    try {
      const api = await getApi();
      const result = await api.admin.withdrawals(filterStatus, p);
      setData(result);
    } catch (err) {
      toast.error('Não foi possível carregar os levantamentos.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(page, status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  const changeStatus = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const approve = async () => {
    if (!approveTarget) return;
    setProcessing(true);
    try {
      const api = await getApi();
      await api.admin.approveWithdrawal(approveTarget.id);
      toast.success('Levantamento aprovado.', 'Aguarda a confirmação de pagamento.');
      setApproveTarget(null);
      await load(page, status);
    } catch (err) {
      toast.error('Não foi possível aprovar.', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  const markPaid = async () => {
    if (!payTarget) return;
    setProcessing(true);
    try {
      const api = await getApi();
      await api.admin.markWithdrawalPaid(payTarget.id);
      toast.success('Levantamento marcado como pago.');
      setPayTarget(null);
      await load(page, status);
    } catch (err) {
      toast.error('Não foi possível marcar como pago.', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  const reject = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError('Informe o motivo da rejeição.');
      return;
    }
    setProcessing(true);
    try {
      const api = await getApi();
      await api.admin.rejectWithdrawal(rejectTarget.id, rejectReason);
      toast.success('Levantamento rejeitado.', 'O valor foi devolvido ao saldo do utilizador.');
      setRejectTarget(null);
      setRejectReason('');
      await load(page, status);
    } catch (err) {
      toast.error('Não foi possível rejeitar.', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Gestão"
        title="Levantamentos"
        description="Aprove pedidos, confirme pagamentos e rejeite operações com motivo registado."
      />

      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            onClick={() => changeStatus(tab.value)}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition ${
              status === tab.value
                ? 'border-violet-500/40 bg-violet-500/[0.14] text-white'
                : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <PageLoader label="A carregar levantamentos…" />
      ) : data && data.items.length === 0 ? (
        <div className="card">
          <EmptyState icon={SearchX} title="Sem levantamentos neste estado" description="Novos pedidos aparecerão aqui." />
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {data?.items.map((withdrawal) => (
              <div key={withdrawal.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/[0.08] text-rose-300">
                      <Banknote className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-lg font-semibold text-white">{formatKz(withdrawal.amount)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {METHOD_LABELS[withdrawal.method] ?? withdrawal.method} · {formatDateTime(withdrawal.createdAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={withdrawal.status} />
                </div>

                <div className="mt-4 grid gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5 text-xs text-slate-400 sm:grid-cols-2">
                  <div>
                    <span className="text-slate-600">Utilizador: </span>
                    <span className="font-medium text-slate-200">{withdrawal.userName ?? '—'}</span>
                    {withdrawal.userPhone && (
                      <span className="ml-2 font-mono text-slate-500">{formatPhone(withdrawal.userPhone)}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-600">Destino: </span>
                    <span className="font-mono text-slate-300">{withdrawal.destination}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-600">ID: </span>
                    <span className="font-mono text-slate-500">{withdrawal.id}</span>
                  </div>
                </div>

                {withdrawal.rejectionReason && (
                  <p className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-xs text-rose-200">
                    Motivo: {withdrawal.rejectionReason}
                  </p>
                )}
                {withdrawal.status === 'paid' && withdrawal.paidAt && (
                  <p className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-xs text-emerald-200">
                    Pago em {formatDateTime(withdrawal.paidAt)}.
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.05] pt-4">
                  {withdrawal.status === 'pending' && (
                    <>
                      <Button variant="danger" size="sm" onClick={() => { setRejectTarget(withdrawal); setRejectReason(''); setRejectError(''); }} icon={<X className="h-3.5 w-3.5" />}>
                        Rejeitar
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setApproveTarget(withdrawal)} icon={<Check className="h-3.5 w-3.5" />}>
                        Aprovar
                      </Button>
                    </>
                  )}
                  {withdrawal.status === 'processing' && (
                    <Button variant="success" size="sm" onClick={() => setPayTarget(withdrawal)} icon={<Banknote className="h-3.5 w-3.5" />}>
                      Marcar como pago
                    </Button>
                  )}
                  {withdrawal.status === 'paid' && (
                    <span className="text-xs text-emerald-300">Pagamento confirmado</span>
                  )}
                  {withdrawal.status === 'rejected' && (
                    <span className="text-xs text-slate-500">Valor devolvido ao utilizador</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />}
        </>
      )}

      <ConfirmDialog
        open={Boolean(approveTarget)}
        onClose={() => {
          if (!processing) setApproveTarget(null);
        }}
        title="Aprovar levantamento"
        description={
          approveTarget
            ? `Aprovar ${formatKz(approveTarget.amount)} para ${approveTarget.userName ?? 'o utilizador'}? O pedido passará para "em processamento" e o valor já está reservado do saldo.`
            : ''
        }
        confirmLabel="Aprovar pedido"
        loading={processing}
        onConfirm={approve}
      />

      <ConfirmDialog
        open={Boolean(payTarget)}
        onClose={() => {
          if (!processing) setPayTarget(null);
        }}
        title="Confirmar pagamento"
        description={
          payTarget
            ? `Confirma que ${formatKz(payTarget.amount)} foram efetivamente pagos para ${payTarget.destination}? Esta acção é irreversível.`
            : ''
        }
        confirmLabel="Marcar como pago"
        tone="success"
        loading={processing}
        onConfirm={markPaid}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => {
          if (!processing) {
            setRejectTarget(null);
            setRejectReason('');
            setRejectError('');
          }
        }}
        title="Rejeitar levantamento"
        description={rejectTarget ? `${formatKz(rejectTarget.amount)} · ${METHOD_LABELS[rejectTarget.method]}` : ''}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setRejectTarget(null)} disabled={processing}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={reject} loading={processing}>
              Confirmar rejeição
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="label">Motivo da rejeição</label>
          <textarea
            value={rejectReason}
            onChange={(e) => {
              setRejectReason(e.target.value);
              setRejectError('');
            }}
            rows={4}
            className={`input resize-none ${rejectError ? 'input-error' : ''}`}
            placeholder="Ex.: dados de destino incorrectos, valor indisponível…"
            autoFocus
          />
          {rejectError && <p className="text-xs font-medium text-rose-400">{rejectError}</p>}
          <p className="text-xs text-slate-500">O valor será devolvido ao saldo disponível do utilizador.</p>
        </div>
      </Modal>
    </div>
  );
}
