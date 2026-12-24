import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Share2,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import { PageLoader } from '../components/ui/Spinner';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { TeamData } from '../lib/types';
import { formatDate, formatKz, initials } from '../lib/format';

function maskPhone(phone: string): string {
  if (phone.length !== 9) return phone;
  return `${phone.slice(0, 3)} *** ${phone.slice(6)}`;
}

export default function TeamPage() {
  const toast = useToast();
  const [team, setTeam] = useState<TeamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const api = await getApi();
        const result = await api.team();
        if (active) setTeam(result);
      } catch (err) {
        toast.error('Não foi possível carregar a equipa.', err instanceof Error ? err.message : undefined);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [toast]);

  const copy = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1800);
      toast.success(kind === 'code' ? 'Código copiado.' : 'Link de convite copiado.');
    } catch {
      toast.error('Não foi possível copiar.');
    }
  };

  const share = async () => {
    if (!team) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'KAPITAL',
          text: 'Junte-se à KAPITAL com o meu código de referência.',
          url: team.link,
        });
      } catch {
        /* cancelado pelo utilizador */
      }
    } else {
      await copy(team.link, 'link');
    }
  };

  if (loading) return <PageLoader label="A carregar a equipa…" />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Rede"
        title="Equipa e referências"
        description="Convide novas pessoas e acompanhe a actividade da sua rede."
      />

      <div className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-700/40 via-void-700 to-void-800 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
              O seu código de referência
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-[0.2em] text-white">{team?.code}</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/60">
              Partilhe o seu link de convite. Cada pessoa que se registar com o seu código ficará
              associada à sua equipa, sem comissões automáticas.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void copy(team?.code ?? '', 'code')}
                icon={copied === 'code' ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              >
                Copiar código
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void copy(team?.link ?? '', 'link')}
                icon={copied === 'link' ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              >
                Copiar link
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void share()} icon={<Share2 className="h-4 w-4" />}>
                Partilhar
              </Button>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-void-900/60 p-5 lg:min-w-[230px]">
            <Users className="h-6 w-6 text-violet-300" />
            <p className="mt-3 text-3xl font-semibold text-white">{team?.stats.totalMembers ?? 0}</p>
            <p className="text-xs text-white/55">pessoas convidadas</p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Membros da equipa', value: String(team?.stats.totalMembers ?? 0), icon: Users, tone: 'text-violet-300' },
          { label: 'Membros activos', value: String(team?.stats.activeMembers ?? 0), icon: TrendingUp, tone: 'text-emerald-300' },
          { label: 'Total investido', value: formatKz(team?.stats.totalInvested ?? 0), icon: Wallet, tone: 'text-cyan-300' },
          { label: 'Total depositado', value: formatKz(team?.stats.totalDeposited ?? 0), icon: UserPlus, tone: 'text-fuchsia-300' },
        ].map((stat) => (
          <div key={stat.label} className="card p-5">
            <div className="flex items-center justify-between">
              <stat.icon className={`h-4 w-4 ${stat.tone}`} />
            </div>
            <p className="mt-3 text-xl font-semibold text-white">{stat.value}</p>
            <p className="mt-1 text-xs text-slate-500">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Membros convidados</h2>
          <Link to="/app/perfil" className="text-xs font-medium text-violet-300 hover:text-violet-200">
            Gerir perfil
          </Link>
        </div>
        {team && team.members.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Users}
              title="Ainda não convidou ninguém"
              description="Partilhe o seu código de referência para começar a construir a sua equipa."
              action={
                <Button variant="secondary" onClick={() => void copy(team.link, 'link')} icon={<Copy className="h-4 w-4" />}>
                  Copiar link de convite
                </Button>
              }
            />
          </div>
        ) : (
          <div className="card divide-y divide-white/[0.04]">
            {team?.members.map((member) => (
              <div key={member.id} className="flex items-center gap-3.5 p-4 sm:px-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-xs font-semibold text-violet-200">
                  {initials(member.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{member.fullName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {maskPhone(member.phone)} · entrou em {formatDate(member.joinedAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-slate-300">
                    {member.investmentsCount} investimento{member.investmentsCount === 1 ? '' : 's'}
                  </p>
                  <p className="text-[10px] text-slate-600">participações</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {team && team.members.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-4 text-sm font-semibold text-white">Histórico de referências</h2>
          <div className="card p-5">
            <ol className="relative space-y-5 border-l border-white/10 pl-5">
              {team.history.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-void-800 bg-violet-400" />
                  <p className="text-sm font-medium text-white">{entry.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">Registado em {formatDate(entry.joinedAt)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
        <Users className="mt-0.5 h-4 w-4 shrink-0" />
        A KAPITAL não cria comissões ou rendimentos automáticos por referências. Qualquer programa de
        recompensas será comunicado com regras previamente definidas.
      </p>
    </div>
  );
}
