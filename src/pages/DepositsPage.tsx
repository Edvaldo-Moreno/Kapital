import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileImage, Plus } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/Badge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Spinner';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { Deposit, Paginated } from '../lib/types';
import { formatDateTime, formatKz } from '../lib/format';

export default function DepositsPage() {
  const toast = useToast();
  const [data, setData] = useState<Paginated<Deposit> | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<Deposit | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const load = async (p: number) => {
    setLoading(true);
    try {
      const api = await getApi();
      const result = await api.deposits.list(p);
      setData(result);
    } catch (err) {
      toast.error('Não foi possível carregar os depósitos.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const openPreview = async (deposit: Deposit) => {
    setPreview(deposit);
    setPreviewUrl(null);
    setPreviewLoading(true);
    try {
      const api = await getApi();
      const url = await api.deposits.receiptUrl(deposit.id);
      setPreviewUrl(url);
    } catch {
      toast.error('Não foi possível abrir o comprovativo.');
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Movimentos"
        title="Depósitos"
        description="Acompanhe os pedidos de depósito e o estado de cada comprovativo."
        action={
          <Link to="/app/depositos/novo">
            <Button icon={<Plus className="h-4 w-4" />}>Novo depósito</Button>
          </Link>
        }
      />

      {loading && !data ? (
        <PageLoader label="A carregar depósitos…" />
      ) : data && data.items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FileImage}
            title="Nenhum depósito registado"
            description="Quando enviar um comprovativo, o pedido aparecerá aqui para acompanhamento."
            action={
              <Link to="/app/depositos/novo" className="btn-primary px-5 py-2.5 text-sm">
                Fazer um depósito
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {data?.items.map((deposit) => (
              <div key={deposit.id} className="card card-hover p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-300">
                      <FileImage className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-base font-semibold text-white">{formatKz(deposit.amount)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {methodLabel(deposit.method)} · {formatDateTime(deposit.createdAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={deposit.status} />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                    {deposit.reference && (
                      <span>
                        Referência: <span className="font-mono text-slate-300">{deposit.reference}</span>
                      </span>
                    )}
                    <span>
                      ID: <span className="font-mono">{deposit.id.slice(0, 8).toUpperCase()}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openPreview(deposit)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-violet-500/40 hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Ver comprovativo
                  </button>
                </div>
                {deposit.status === 'rejected' && deposit.rejectionReason && (
                  <p className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-xs text-rose-200">
                    Motivo da rejeição: {deposit.rejectionReason}
                  </p>
                )}
                {deposit.status === 'pending' && (
                  <p className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-200/90">
                    A aguardar validação administrativa. O envio do comprovativo não confirma o pagamento.
                  </p>
                )}
              </div>
            ))}
          </div>
          {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />}
        </>
      )}

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title="Comprovativo do depósito"
        description={preview ? `${formatKz(preview.amount)} · ${methodLabel(preview.method)}` : undefined}
        size="md"
      >
        {previewLoading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
          </div>
        ) : previewUrl ? (
          <img
            src={previewUrl}
            alt="Comprovativo do depósito"
            className="max-h-[55vh] w-full rounded-xl object-contain"
          />
        ) : (
          <p className="rounded-xl bg-white/[0.03] p-5 text-center text-sm text-slate-400">
            O comprovativo está guardado em armazenamento privado e não está disponível para pré-visualização.
          </p>
        )}
      </Modal>
    </div>
  );
}

function methodLabel(method: string): string {
  const labels: Record<string, string> = {
    multicaixa: 'Multicaixa Express',
    paypay: 'PayPay',
    unitel: 'Unitel Money',
    iban: 'IBAN',
  };
  return labels[method] ?? method;
}
