import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Copy,
  Check,
  Edit3,
  Fingerprint,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Smartphone,
  UserRound,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { VipBadge } from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { PageLoader } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { ProfileData, UserVipStatus } from '../lib/types';
import { copyText } from '../lib/clipboard';
import { formatDate, formatDateTime, formatKz, formatPhone, initials } from '../lib/format';
import { validateFullName, validatePassword, validatePasswordsMatch } from '../lib/validation';
import { MAX_VIP_LEVEL } from '../lib/vip';

export default function ProfilePage() {
  const { user: authUser, signOut, updatePassword, refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [vip, setVip] = useState<UserVipStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [copied, setCopied] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [changingPassword, setChangingPassword] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const api = await getApi();
      const [result, vipData] = await Promise.all([
        api.profile(),
        api.vipStatus ? api.vipStatus().catch(() => null) : Promise.resolve(null),
      ]);
      setProfile(result);
      setVip(vipData);
      setName(result.user.fullName);
    } catch (err) {
      toast.error('Não foi possível carregar o perfil.', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyId = async () => {
    if (!profile) return;
    const ok = await copyText(profile.user.id);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast.success('Identificador copiado.');
    } else {
      toast.error('Não foi possível copiar.');
    }
  };

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    const check = validateFullName(name);
    if (!check.valid) {
      setNameError(check.error ?? 'Nome inválido.');
      return;
    }
    setSavingName(true);
    try {
      const api = await getApi();
      await api.updateProfileName(name.trim());
      toast.success('Perfil actualizado.');
      setEditOpen(false);
      await Promise.all([load(), refresh()]);
    } catch (err) {
      toast.error('Não foi possível actualizar o perfil.', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingName(false);
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordErrors({});
    const current = validatePassword(currentPassword);
    if (!current.valid) setPasswordErrors((e) => ({ ...e, current: current.error! }));
    const next = validatePassword(newPassword);
    if (!next.valid) setPasswordErrors((e) => ({ ...e, next: next.error! }));
    const match = validatePasswordsMatch(newPassword, confirmPassword);
    if (!match.valid) setPasswordErrors((e) => ({ ...e, confirm: match.error! }));
    if (!current.valid || !next.valid || !match.valid) return;

    setChangingPassword(true);
    try {
      await updatePassword(currentPassword, newPassword);
      toast.success('Palavra-passe alterada.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error('Não foi possível alterar a palavra-passe.', err instanceof Error ? err.message : undefined);
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading && !profile) return <PageLoader label="A carregar o perfil…" />;
  const data = profile;
  const vipLevel = vip?.currentVipLevel ?? 0;
  const longTermCount = vip?.longTermInvestmentsCount ?? 0;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Conta"
        title="Perfil"
        description="Consulte os seus dados, nível VIP, segurança e actividade recente."
      />

      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-700/35 via-void-700 to-void-800 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-fuchsia-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gradient font-display text-xl font-bold text-white shadow-glow">
            {initials(data?.user.fullName ?? authUser?.fullName ?? 'U')}
          </div>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-semibold text-white">{data?.user.fullName}</h2>
              <VipBadge level={vipLevel} />
              <span className="badge border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Conta activa
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-400">{formatPhone(data?.user.phone ?? '')}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Membro desde {formatDate(data?.user.createdAt)} · ID {data?.user.id.slice(0, 8).toUpperCase()}
              {' · '}
              {longTermCount}/{MAX_VIP_LEVEL} investimentos de longo prazo
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)} icon={<Edit3 className="h-4 w-4" />}>
            Editar nome
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-5">
          <div className="card p-6">
            <h2 className="mb-4 text-sm font-semibold text-white">Dados da conta</h2>
            <dl className="space-y-4">
              {[
                { icon: UserRound, label: 'Nome completo', value: data?.user.fullName },
                { icon: Smartphone, label: 'Telefone', value: formatPhone(data?.user.phone ?? '') },
                { icon: Fingerprint, label: 'Código de referência', value: data?.user.referralCode },
                { icon: Mail, label: 'Data de registo', value: formatDate(data?.user.createdAt) },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-slate-400">
                    <row.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <dt className="text-[11px] uppercase tracking-wider text-slate-500">{row.label}</dt>
                    <dd className="truncate text-sm font-medium text-white">{row.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            <div className="mt-5 border-t border-white/[0.05] pt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">Identificador da conta</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-300">{data?.user.id}</p>
                </div>
                <button
                  type="button"
                  onClick={copyId}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-violet-500/40 hover:text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="mb-4 text-sm font-semibold text-white">Actividade recente</h2>
            {data && data.activity.length > 0 ? (
              <div className="space-y-4">
                {data.activity.slice(0, 8).map((log) => (
                  <div key={log.id} className="flex items-start gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-200">{humanizeAction(log.action)}</p>
                      {log.details && <p className="mt-0.5 truncate text-xs text-slate-500">{log.details}</p>}
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-600">{formatDateTime(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={ShieldCheck} title="Sem actividade registada" description="As suas acções aparecerão aqui." />
            )}
          </div>
        </div>

        <div className="space-y-5">
          <div className="card p-6">
            <h2 className="mb-4 text-sm font-semibold text-white">Resumo financeiro</h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Disponível', value: formatKz(data?.wallet.available ?? 0) },
                { label: 'Investido', value: formatKz(data?.wallet.invested ?? 0) },
                { label: 'Rendimentos', value: formatKz(data?.wallet.totalEarned ?? 0) },
                { label: 'Equipos', value: String(data?.teamCount ?? 0) },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">{item.label}</p>
                  <p className="mt-1 text-sm font-semibold text-white">{item.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Apenas o nome completo pode ser editado. O telefone e o identificador são geridos pela
              administração.
            </p>
          </div>

          <div className="card p-6">
            <div className="mb-4 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-violet-300" />
              <h2 className="text-sm font-semibold text-white">Alterar palavra-passe</h2>
            </div>
            <form onSubmit={changePassword} className="space-y-3.5" noValidate>
              <Input
                label="Palavra-passe actual"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                error={passwordErrors.current}
              />
              <Input
                label="Nova palavra-passe"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                error={passwordErrors.next}
                hint="Mínimo 8 caracteres, com letras e números."
              />
              <Input
                label="Confirmar nova palavra-passe"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={passwordErrors.confirm}
              />
              <Button type="submit" size="sm" loading={changingPassword} icon={<ShieldCheck className="h-4 w-4" />}>
                Actualizar palavra-passe
              </Button>
            </form>
          </div>

          <div className="card p-6">
            <h2 className="mb-2 text-sm font-semibold text-white">Sessão</h2>
            <p className="mb-4 text-xs leading-relaxed text-slate-500">
              Terminar a sessão revoga o acesso neste dispositivo. Em produção, as sessões são geridas pelo
              Supabase Auth.
            </p>
            <Button variant="danger" size="sm" fullWidth onClick={() => setLogoutOpen(true)} icon={<LogOut className="h-4 w-4" />}>
              Terminar sessão
            </Button>
          </div>
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => {
          if (!savingName) setEditOpen(false);
        }}
        title="Editar nome completo"
        description="Este é o único dado que pode alterar directamente."
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={savingName}>
              Cancelar
            </Button>
            <Button onClick={saveName} loading={savingName}>
              Guardar alterações
            </Button>
          </div>
        }
      >
        <form onSubmit={saveName} className="space-y-3">
          <Input
            label="Nome completo"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameError('');
            }}
            error={nameError}
            autoFocus
          />
          {nameError && <p className="text-xs text-rose-400">{nameError}</p>}
        </form>
      </Modal>

      <Modal open={logoutOpen} onClose={() => setLogoutOpen(false)} title="Terminar sessão" size="sm"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setLogoutOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await signOut();
                navigate('/entrar');
              }}
            >
              Terminar sessão
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-slate-300">
          Tem a certeza de que pretende terminar a sessão nesta conta?
        </p>
      </Modal>
    </div>
  );
}

function humanizeAction(action: string): string {
  const map: Record<string, string> = {
    USER_REGISTERED: 'Conta criada',
    LOGIN: 'Sessão iniciada',
    PASSWORD_CHANGED: 'Palavra-passe alterada',
    PROFILE_UPDATED: 'Perfil actualizado',
    DEPOSIT_REQUESTED: 'Depósito solicitado',
    DEPOSIT_APPROVED: 'Depósito aprovado',
    DEPOSIT_REJECTED: 'Depósito rejeitado',
    WITHDRAWAL_REQUESTED: 'Levantamento solicitado',
    WITHDRAWAL_APPROVED: 'Levantamento aprovado',
    WITHDRAWAL_REJECTED: 'Levantamento rejeitado',
    WITHDRAWAL_PAID: 'Levantamento pago',
    INVESTMENT_CREATED: 'Investimento criado',
    INVESTMENT_COMPLETED: 'Investimento concluído',
    REFERRAL_LINKED: 'Referência associada',
    SEED: 'Base de demonstração inicializada',
  };
  return map[action] ?? action;
}
