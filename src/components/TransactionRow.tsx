import { ArrowDownLeft, ArrowUpRight, Layers, Settings2, TrendingUp } from 'lucide-react';
import type { Transaction } from '../lib/types';
import { formatDateTime, formatKz } from '../lib/format';
import clsx from 'clsx';

const config = {
  deposit: { icon: ArrowDownLeft, tone: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' },
  withdrawal: { icon: ArrowUpRight, tone: 'bg-rose-500/10 text-rose-300 border-rose-500/20' },
  investment: { icon: Layers, tone: 'bg-violet-500/10 text-violet-300 border-violet-500/20' },
  investment_return: { icon: TrendingUp, tone: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20' },
  adjustment: { icon: Settings2, tone: 'bg-slate-500/10 text-slate-300 border-slate-500/20' },
} as const;

export function transactionIcon(type: Transaction['type'], direction: Transaction['direction']) {
  const base = config[type];
  if (type === 'withdrawal' && direction === 'credit') {
    return { Icon: ArrowDownLeft, tone: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' };
  }
  return { Icon: base.icon, tone: base.tone };
}

export default function TransactionRow({ transaction, compact = false }: { transaction: Transaction; compact?: boolean }) {
  const { Icon, tone } = transactionIcon(transaction.type, transaction.direction);
  const positive = transaction.direction === 'credit';

  return (
    <div className={clsx('flex items-center gap-3.5 py-3.5', compact && 'py-3')}>
      <span className={clsx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border', tone)}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{transaction.description}</p>
        <p className="mt-0.5 text-xs text-slate-500">{formatDateTime(transaction.createdAt)}</p>
      </div>
      <div className="text-right">
        <p className={clsx('text-sm font-semibold tabular-nums', positive ? 'text-emerald-300' : 'text-rose-300')}>
          {positive ? '+' : '−'}
          {formatKz(transaction.amount)}
        </p>
        {!compact && (
          <p className="mt-0.5 text-[11px] text-slate-500">
            Saldo: {formatKz(transaction.balanceAfter)}
          </p>
        )}
      </div>
    </div>
  );
}
