import { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  KeyRound,
  Search,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { PageLoader } from '../../components/ui/Spinner';
import { useToast } from '../../context/ToastContext';
import { getApi } from '../../services/api';
import type { AdminUserRow, Paginated } from '../../lib/types';
import { copyText } from '../../lib/clipboard';
import { formatDate, formatKz, formatPhone, initials } from '../../lib/format';
import { validatePassword } from '../../lib/validation';

export default function AdminUsersPage() {
  const toast = useToast();
  const [data, setData] = useState<Paginated<AdminUserRow> | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ user: AdminUserRow; block: boolean } | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const load = async (p: number) => {
    setLoading(true);
    try {
      const api = await getApi();
      const result = await api.admin.users(debouncedQuery, p);
      setData(result);
    } catch (err) {
      toast.error('Não foi possível carregar os utilizadores.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debouncedQuery]);

  const toggleStatus = async () => {
    if (!confirmAction) return;
    setProcessing(true);
    try {
      const api = await getApi();
      await api.admin.setUserStatus(confirmAction.user.id, confirmAction.block ? 'blocked' : 'active');
      toast.success(confirmAction.block ? 'Conta bloqueada.' : 'Conta desbloqueada.');
      setConfirmAction(null);
      await load(page);
    } catch (err) {
      toast.error('Não foi possível alterar o estado.', err instanceof Error ? err.message : undefined);
    } finally {
      setProcessing(false);
    }
  };

  const resetPassword = async () => {
    if (!resetTarget) return;
    setResetError('');
    const check = validatePassword(newPassword);
    if (!check.valid) {
      setResetError(check.error ?? 'Palavra-passe inválida.');
      return;
    }
    setProcessing(true);
    try {
      const api = await getApi();
      await api.admin.resetUserPassword(resetTarget.id, newPassword);
      toast.success('Palavra-passe reposta.', 'Comunique a nova palavra-passe ao utilizador de forma segura.');
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Não foi possível repor a palavra-passe.');
    } finally {
      setProcessing(false);
    }
  };

  const copy = async (value: string, label: string) => {
    const ok = await copyText(value);
    if (ok) {
      toast.success(`${label} copiado.`);
    } else {
      toast.error('Não foi possível copiar.');
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Gestão"
        title="Utilizadores"
        description="Consulte contas, saldos e historial. Bloqueios ficam registados na auditoria."
      />

      <div className="card mb-5 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar por nome, telefone, ID ou código de referência…"
            className="input pl-11"
            aria-label="Pesquisar utilizadores"
          />
        </div>
      </div>

      {loading && !data ? (
        <PageLoader label="A carregar utilizadores…" />
      ) : data && data.items.length === 0 ? (
        <div className="card">
          <EmptyState icon={UserRound} title="Nenhum utilizador encontrado" description="Ajuste a pesquisa ou aguarde novos registos." />
        </div>
      ) : (
        <>
          <div className="card overflow-hidden">
            <div className="hidden grid-cols-[1.6fr_0.9fr_0.7fr_0.7fr_1.2fr] gap-4 border-b border-white/[0.06] px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 md:grid">
              <span>Utilizador</span>
              <span>Telefone</span>
              <span>Disponível</span>
              <span>Investido</span>
              <span className="text-right">Acções</span>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {data?.items.map((user) => (
                <div
                  key={user.id}
                  className="grid gap-3 px-5 py-4 md:grid-cols-[1.6fr_0.9fr_0.7fr_0.7fr_1.2fr] md:items-center"
                >
                  <button type="button" onClick={() => setSelected(user)} className="flex items-center gap-3 text-left">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
                      {initials(user.fullName)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-white">{user.fullName}</span>
                      <span className="block truncate text-[11px] text-slate-500">
                        {user.referralCode} · registado em {formatDate(user.createdAt)}
                      </span>
                    </span>
                  </button>
                  <div className="md:overflow-hidden">
                    <span className="text-xs text-slate-300 md:hidden">Telefone: </span>
                    <span className="font-mono text-xs text-slate-300">{formatPhone(user.phone)}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 md:hidden">Disponível: </span>
                    <span className="text-xs font-medium text-emerald-300">{formatKz(user.available)}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 md:hidden">Investido: </span>
                    <span className="text-xs font-medium text-violet-200">{formatKz(user.invested)}</span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <StatusBadge status={user.status} />
                    <Button
                      variant={user.status === 'active' ? 'ghost' : 'secondary'}
                      size="sm"
                      onClick={() => setConfirmAction({ user, block: user.status === 'active' })}
                      icon={user.status === 'active' ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    >
                      {user.status === 'active' ? 'Bloquear' : 'Desbloquear'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />}
        </>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.fullName}
        description="Detalhes da conta"
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Telefone', value: formatPhone(selected.phone) },
                { label: 'Estado', value: selected.status === 'active' ? 'Activa' : 'Bloqueada' },
                { label: 'Disponível', value: formatKz(selected.available) },
                { label: 'Investido', value: formatKz(selected.invested) },
                { label: 'Código', value: selected.referralCode },
                { label: 'Registo', value: formatDate(selected.createdAt) },
              ].map((row) => (
                <div key={row.label} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">{row.label}</p>
                  <p className="mt-1 text-sm font-medium text-white">{row.value}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">ID da conta</p>
                <p className="font-mono text-xs text-slate-300">{selected.id}</p>
              </div>
              <button
                type="button"
                onClick={() => void copy(selected.id, 'ID')}
                className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:text-white"
                aria-label="Copiar ID"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setResetTarget(selected);
                  setNewPassword('');
                }}
                icon={<KeyRound className="h-4 w-4" />}
              >
                Repor palavra-passe
              </Button>
              <Button
                variant={selected.status === 'active' ? 'danger' : 'success'}
                size="sm"
                onClick={() => {
                  setConfirmAction({ user: selected, block: selected.status === 'active' });
                  setSelected(null);
                }}
              >
                {selected.status === 'active' ? 'Bloquear conta' : 'Desbloquear conta'}
              </Button>
            </div>
            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              As alterações ficam registadas na auditoria. Contas administrativas não podem ser bloqueadas
              por este painel.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => {
          if (!processing) setConfirmAction(null);
        }}
        title={confirmAction?.block ? 'Bloquear conta' : 'Desbloquear conta'}
        description={
          confirmAction?.block
            ? `A conta de ${confirmAction?.user.fullName} deixará de aceder à plataforma até ser desbloqueada.`
            : `A conta de ${confirmAction?.user.fullName} voltará a ter acesso normal.`
        }
        confirmLabel={confirmAction?.block ? 'Bloquear' : 'Desbloquear'}
        tone={confirmAction?.block ? 'danger' : 'success'}
        loading={processing}
        onConfirm={toggleStatus}
      />

      <Modal
        open={Boolean(resetTarget)}
        onClose={() => {
          if (!processing) {
            setResetTarget(null);
            setResetError('');
          }
        }}
        title="Repor palavra-passe"
        description={`Conta: ${resetTarget?.fullName ?? ''}`}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setResetTarget(null)} disabled={processing}>
              Cancelar
            </Button>
            <Button onClick={resetPassword} loading={processing}>
              Repor palavra-passe
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Input
            label="Nova palavra-passe temporária"
            type="password"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              setResetError('');
            }}
            error={resetError}
            hint="Mínimo 8 caracteres, com letras e números. Comunique ao utilizador por um canal seguro."
            autoFocus
          />
        </div>
      </Modal>
    </div>
  );
}
