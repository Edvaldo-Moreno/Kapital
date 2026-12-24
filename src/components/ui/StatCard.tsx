import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import clsx from 'clsx';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: 'violet' | 'magenta' | 'emerald' | 'cyan' | 'amber';
  className?: string;
}

const accents = {
  violet: 'bg-violet-500/[0.1] text-violet-300 border-violet-500/20',
  magenta: 'bg-fuchsia-500/[0.1] text-fuchsia-300 border-fuchsia-500/20',
  emerald: 'bg-emerald-500/[0.1] text-emerald-300 border-emerald-500/20',
  cyan: 'bg-cyan-500/[0.1] text-cyan-300 border-cyan-500/20',
  amber: 'bg-amber-500/[0.1] text-amber-300 border-amber-500/20',
};

export default function StatCard({ icon: Icon, label, value, hint, accent = 'violet', className }: StatCardProps) {
  return (
    <div className={clsx('card card-hover p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <div className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-[22px]">{value}</div>
        </div>
        <div className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border', accents[accent])}>
          <Icon className="h-[18px] w-[18px]" />
        </div>
      </div>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
