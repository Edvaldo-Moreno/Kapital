import clsx from 'clsx';
import { Crown } from 'lucide-react';
import type { ReactNode } from 'react';

type Tone = 'violet' | 'emerald' | 'amber' | 'rose' | 'slate' | 'cyan';

const tones: Record<Tone, string> = {
  violet: 'border-violet-500/30 bg-violet-500/10 text-violet-200',
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  rose: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  slate: 'border-white/10 bg-white/[0.05] text-slate-300',
  cyan: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200',
};

export function Badge({ tone = 'slate', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={clsx('badge', tones[tone], className)}>{children}</span>;
}

export function VipBadge({ level, className }: { level: number; className?: string }) {
  const style =
    level >= 5
      ? 'border-amber-400/40 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 text-amber-200 shadow-glow-sm'
      : level >= 2
        ? 'border-violet-400/40 bg-gradient-to-r from-violet-500/25 to-fuchsia-500/20 text-violet-100'
        : level === 1
          ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
          : 'border-white/15 bg-white/[0.06] text-slate-300';

  return (
    <span className={clsx('badge gap-1.5 font-semibold tracking-wide', style, className)}>
      <Crown className="h-3.5 w-3.5" />
      VIP {level}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: Tone }> = {
    pending: { label: 'Pendente', tone: 'amber' },
    approved: { label: 'Aprovado', tone: 'emerald' },
    rejected: { label: 'Rejeitado', tone: 'rose' },
    processing: { label: 'Em processamento', tone: 'cyan' },
    paid: { label: 'Pago', tone: 'emerald' },
    active: { label: 'Activo', tone: 'emerald' },
    inactive: { label: 'Inactivo', tone: 'slate' },
    draft: { label: 'Rascunho', tone: 'violet' },
    completed: { label: 'Concluído', tone: 'violet' },
    cancelled: { label: 'Cancelado', tone: 'rose' },
    blocked: { label: 'Bloqueado', tone: 'rose' },
  };
  const entry = map[status] ?? { label: status, tone: 'slate' as Tone };
  return (
    <Badge tone={entry.tone}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {entry.label}
    </Badge>
  );
}
