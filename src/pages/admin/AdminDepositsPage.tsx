import { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  FileImage,
  SearchX,
  X,
} from 'lucide-react';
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
import type { Deposit, Paginated } from '../../lib/types';
import { formatDateTime, formatKz, formatPhone } from '../../lib/format';

const tabs = [
  { value: 'pending', label: 'Pendentes' },
  { value: 'approved', label: 'Aprovados' },
  { value: 'rejected', label: 'Rejeitados' },
  { value: '', label: 'Todos' },
];

const METHOD_LABELS: Record<string, string> = {
  multicaixa: 'Multicaixa Express',
  paypay: 'PayPay',
  unitel: 'Unitel Money',
  iban: 'IBAN',
};

export default function AdminDepositsPage() {
  const toast = useToast();
  const [data, setData] = useState<Paginated<Deposit> | null>(null);
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [approveTarget, setApproveTarget] = useState<Deposit | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Deposit | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [preview, setPreview] = useState<Deposit | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [processing, setProcessing] = useState(false);

  const load = async (p: number, filterStatus: string) => {
    setLoading(true);
    try {
      const api = await getApi();
      const result = await api.admin.deposits(filterStatus, p);
      setData(result);
    } catch (err) {
      toast.error('Não foi possível carregar os depósitos.', err instanceof Error ? err.message : undefined);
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
      await api.admin.approveDeposit(approveTarget.id);
      toast.success('Depósito aprovado.', `${formatKz(approveTarget.amount)} creditados na carteira.`);
      setApproveTarget(null);
      await load(page, status);
    } catch (err) {
      toast.error('Não foi possível aprovar o depósito.', err instanceof Error ? err.message : undefined);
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
      await api.admin.rejectDeposit(rejectTarget.id, rejectReason);
      toast.success('Depósito rejeitado.');
      setRejectTarget(null);
      setRejectReason('');
      await load(page, status);
    } catch (err) {
      toast.error('Não foi possível rejeitar o depósito.', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  const openPreview = async (deposit: Deposit) => {
    setPreview(deposit);
    setPreviewUrl(null);
    setPreviewLoading(true);
    try {
      const api = await getApi();
      const url = await api.admin.receiptUrl(deposit.id);
      setPreviewUrl(url);
    } catch {
      toast.error('Não foi possível obter o comprovativo.');
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Gestão"
        title="Depósitos"
        description="Valide comprovativos e aprove ou rejeite pedidos. A aprovação credita o saldo no servidor."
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
        <PageLoader label="A carregar depósitos…" />
      ) : data && data.items.length === 0 ? (
        <div className="card">
          <EmptyState icon={SearchX} title="Sem depósitos neste estado" description="Novos pedidos aparecerão aqui para validação." />
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {data?.items.map((deposit) => (
              <div key={deposit.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-300">
                      <FileImage className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-lg font-semibold text-white">{formatKz(deposit.amount)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {METHOD_LABELS[deposit.method] ?? deposit.method} · {formatDateTime(deposit.createdAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={deposit.status} />
                </div>

                <div className="mt-4 grid gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5 text-xs text-slate-400 sm:grid-cols-2">
                  <div>
                    <span className="text-slate-600">Utilizador: </span>
                    <span className="font-medium text-slate-200">{deposit.userName ?? '—'}</span>
                    {deposit.userPhone && (
                      <span className="ml-2 font-mono text-slate-500">{formatPhone(deposit.userPhone)}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-600">Referência: </span>
                    <span className="font-mono text-slate-300">{deposit.reference || '—'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-600">ID: </span>
                    <span className="font-mono text-slate-500">{deposit.id}</span>
                  </div>
                </div>

                {deposit.status === 'rejected' && deposit.rejectionReason && (
                  <p className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-xs text-rose-200">
                    Motivo: {deposit.rejectionReason}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-4">
                  <button
                    type="button"
                    onClick={() => void openPreview(deposit)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-violet-500/40 hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Ver comprovativo
                  </button>
                  <div className="flex gap-2">
                    {deposit.status === 'pending' ? (
                      <>
                        <Button variant="danger" size="sm" onClick={() => { setRejectTarget(deposit); setRejectReason(''); setRejectError(''); }} icon={<X className="h-3.5 w-3.5" />}>
                          Rejeitar
                        </Button>
                        <Button variant="success" size="sm" onClick={() => setApproveTarget(deposit)} icon={<Check className="h-3.5 w-3.5" />}>
                          Aprovar
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-600">
                        {deposit.status === 'approved' ? `Aprovado em ${formatDateTime(deposit.reviewedAt)}` : `Rejeitado em ${formatDateTime(deposit.reviewedAt)}`}
                      </span>
                    )}
                  </div>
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
        title="Aprovar depósito"
        description={
          approveTarget
            ? `Confirma a validação do comprovativo e o crédito de ${formatKz(approveTarget.amount)} na carteira de ${approveTarget.userName ?? 'o utilizador'}? Esta acção é irreversível.`
            : ''
        }
        confirmLabel="Aprovar e creditar"
        tone="success"
        loading={processing}
        onConfirm={approve}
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
        title="Rejeitar depósito"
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
            placeholder="Ex.: comprovativo ilegível, valor não corresponde, dados incorrectos…"
            autoFocus
          />
          {rejectError && <p className="text-xs font-medium text-rose-400">{rejectError}</p>}
          <p className="text-xs text-slate-500">O motivo ficará visível para o utilizador e registado na auditoria.</p>
        </div>
      </Modal>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title="Comprovativo"
        description={preview ? `${formatKz(preview.amount)} · ${preview.userName ?? ''}` : undefined}
        size="lg"
      >
        {previewLoading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
          </div>
        ) : previewUrl ? (
          <img src={previewUrl} alt="Comprovativo" className="max-h-[60vh] w-full rounded-xl object-contain" />
        ) : (
          <p className="rounded-xl bg-white/[0.03] p-5 text-center text-sm text-slate-400">
            Sem pré-visualização disponível para este comprovativo.
          </p>
        )}
      </Modal>
    </div>
  );
}
