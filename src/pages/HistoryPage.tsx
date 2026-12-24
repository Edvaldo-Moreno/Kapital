import { useEffect, useMemo, useState } from 'react';
import { Download, History, Search } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Pagination from '../components/ui/Pagination';
import TransactionRow from '../components/TransactionRow';
import { PageLoader } from '../components/ui/Spinner';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { Paginated, Transaction } from '../lib/types';
import { formatKz } from '../lib/format';

const typeFilters = [
  { value: '', label: 'Todas' },
  { value: 'deposit', label: 'Depósitos' },
  { value: 'withdrawal', label: 'Levantamentos' },
  { value: 'investment', label: 'Investimentos' },
  { value: 'investment_return', label: 'Rendimentos' },
];

export default function HistoryPage() {
  const toast = useToast();
  const [data, setData] = useState<Paginated<Transaction> | null>(null);
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [direction, setDirection] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async (p: number, filterType: string, filterDirection: string) => {
    setLoading(true);
    try {
      const api = await getApi();
      const result = await api.transactions(p, {
        type: filterType || undefined,
        direction: filterDirection || undefined,
      });
      setData(result);
    } catch (err) {
      toast.error('Não foi possível carregar o histórico.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(page, type, direction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, type, direction]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.items;
    return data.items.filter((tx) => tx.description.toLowerCase().includes(q));
  }, [data, search]);

  const changeFilter = (nextType: string) => {
    setType(nextType);
    setPage(1);
  };

  const changeDirection = (next: string) => {
    setDirection(next);
    setPage(1);
  };

  const exportCsv = () => {
    if (!filtered.length) return;
    const header = 'Data;Tipo;Descricao;Valor (Kz);Direccao;Saldo apos (Kz)\n';
    const rows = filtered
      .map((tx) =>
        [
          new Date(tx.createdAt).toLocaleString('pt-PT'),
          tx.type,
          `"${tx.description.replace(/"/g, '""')}"`,
          tx.amount,
          tx.direction,
          tx.balanceAfter,
        ].join(';'),
      )
      .join('\n');
    const blob = new Blob(['\ufeff' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kapital-historico-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Histórico exportado em CSV.');
  };

  const totals = useMemo(() => {
    const credits = filtered.filter((t) => t.direction === 'credit').reduce((s, t) => s + t.amount, 0);
    const debits = filtered.filter((t) => t.direction === 'debit').reduce((s, t) => s + t.amount, 0);
    return { credits, debits };
  }, [filtered]);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Registos"
        title="Histórico"
        description="Todas as movimentações da sua conta, com filtro e exportação."
        action={
          <Button variant="secondary" onClick={exportCsv} disabled={!filtered.length} icon={<Download className="h-4 w-4" />}>
            Exportar CSV
          </Button>
        }
      />

      <div className="card p-4">
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar na descrição…"
            className="input pl-11"
            aria-label="Pesquisar no histórico"
          />
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {typeFilters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => changeFilter(filter.value)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                type === filter.value
                  ? 'border-violet-500/40 bg-violet-500/[0.14] text-white'
                  : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2 border-t border-white/[0.05] pt-3">
          {[
            { value: '', label: 'Todas as direcções' },
            { value: 'credit', label: 'Entradas' },
            { value: 'debit', label: 'Saídas' },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => changeDirection(item.value)}
              className={`rounded-lg px-3 py-1.5 text-xs transition ${
                direction === item.value ? 'text-violet-200' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Entradas (página)</p>
          <p className="mt-1 text-lg font-semibold text-emerald-300">+{formatKz(totals.credits)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Saídas (página)</p>
          <p className="mt-1 text-lg font-semibold text-rose-300">−{formatKz(totals.debits)}</p>
        </div>
      </div>

      {loading ? (
        <div className="mt-4">
          <PageLoader label="A carregar transações…" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card mt-4">
          <EmptyState
            icon={History}
            title="Sem transações encontradas"
            description="Ajuste os filtros ou realize a sua primeira operação."
          />
        </div>
      ) : (
        <>
          <div className="card mt-4 divide-y divide-white/[0.04] px-5">
            {filtered.map((tx) => (
              <TransactionRow key={tx.id} transaction={tx} />
            ))}
          </div>
          {data && (
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
          )}
        </>
      )}
    </div>
  );
}
