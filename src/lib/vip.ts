import type { Investment, InvestmentPlan } from './types';

export const WITHDRAWAL_MIN_VIP = 2;
export const WITHDRAWAL_START_HOUR = 19; // 19:00 (Africa/Luanda)
export const WITHDRAWAL_END_HOUR = 20;   // 20:00 (Africa/Luanda)
export const MAX_VIP_LEVEL = 10;

/**
 * Formata o prazo de um plano/investimento: 1 dia é apresentado como "24h".
 */
export function formatPlanDuration(days: number | null | undefined): string {
  if (!days || days <= 0) return '—';
  if (days === 1) return '24h';
  return `${days} dias`;
}

/**
 * Calcula o nível VIP com base no total de investimentos de longo prazo
 * (activos ou concluídos): cada investimento de longo prazo soma +1 VIP, até VIP 10.
 */
export function calculateVipLevelFromCount(longTermCount: number): number {
  return Math.min(MAX_VIP_LEVEL, Math.max(0, longTermCount));
}

export function countLongTermInvestments(
  investments: Investment[],
  plans: InvestmentPlan[],
): number {
  return investments.filter((inv) => {
    if (inv.status === 'cancelled') return false;
    const plan = plans.find((p) => p.id === inv.planId);
    return (plan?.category ?? 'long_term') === 'long_term';
  }).length;
}

/**
 * Retorna o nível VIP mínimo exigido para um plano.
 * Por omissão, planos VIP (short_term) exigem VIP 1 e planos de longo prazo exigem VIP 0.
 */
export function getPlanRequiredVip(plan: InvestmentPlan): number {
  if (typeof plan.requiredVipLevel === 'number' && Number.isFinite(plan.requiredVipLevel)) {
    return Math.max(0, Math.min(MAX_VIP_LEVEL, Math.floor(plan.requiredVipLevel)));
  }
  return plan.category === 'short_term' ? 1 : 0;
}

/**
 * Calcula o prazo em dias de um investimento (a partir do plano ou das datas).
 */
export function getInvestmentDurationDays(
  investment: Investment,
  plan?: InvestmentPlan | null,
): number | null {
  if (investment.durationDays && investment.durationDays > 0) return investment.durationDays;
  if (plan?.durationDays && plan.durationDays > 0) return plan.durationDays;
  if (investment.startDate && investment.endDate) {
    const start = new Date(investment.startDate).getTime();
    const end = new Date(investment.endDate).getTime();
    const diff = Math.round((end - start) / 86_400_000);
    if (diff > 0) return diff;
  }
  return null;
}

/**
 * Calcula o ganho total (capital + lucro) previsto de um plano ou investimento.
 */
export function getTotalPayout(
  entryAmount: number,
  totalPayoutAmount?: number | null,
  expectedReturnPct?: number | null,
): number | null {
  if (totalPayoutAmount !== null && totalPayoutAmount !== undefined && totalPayoutAmount >= entryAmount) {
    return totalPayoutAmount;
  }
  if (expectedReturnPct !== null && expectedReturnPct !== undefined && expectedReturnPct >= 0) {
    return Math.round(entryAmount * (1 + expectedReturnPct / 100));
  }
  return null;
}

/**
 * Calcula o lucro diário médio até à data final do plano.
 */
export function calculateDailyProfit(
  entryAmount: number,
  totalPayoutAmount: number | null | undefined,
  durationDays: number | null | undefined,
): number | null {
  if (!totalPayoutAmount || !durationDays || durationDays <= 0) return null;
  const totalProfit = totalPayoutAmount - entryAmount;
  if (totalProfit < 0) return null;
  return totalProfit / durationDays;
}

/**
 * Calcula o lucro acumulado em tempo real (a subir a cada segundo) para um investimento.
 */
export function calculateLiveAccruedProfit(
  investment: Investment,
  plan?: InvestmentPlan | null,
  nowMs: number = Date.now(),
): {
  accrued: number;
  totalProfit: number;
  dailyProfit: number;
  durationDays: number;
  elapsedDays: number;
  progressPct: number;
  totalPayout: number;
} | null {
  const durationDays = getInvestmentDurationDays(investment, plan);
  const totalPayout = getTotalPayout(
    investment.amount,
    investment.totalPayoutAmount ?? plan?.totalPayoutAmount ?? null,
    investment.expectedReturnPct ?? plan?.expectedReturnPct ?? null,
  );
  if (!durationDays || durationDays <= 0 || totalPayout === null) return null;

  const totalProfit = Math.max(0, totalPayout - investment.amount);
  const dailyProfit = totalProfit / durationDays;
  const totalMs = durationDays * 86_400_000;

  if (investment.status === 'completed') {
    const finalProfit = investment.earnings ?? totalProfit;
    return {
      accrued: finalProfit,
      totalProfit: finalProfit,
      dailyProfit,
      durationDays,
      elapsedDays: durationDays,
      progressPct: 100,
      totalPayout: investment.amount + finalProfit,
    };
  }

  const startMs = new Date(investment.createdAt || investment.startDate).getTime();
  const elapsedMs = Math.min(totalMs, Math.max(0, nowMs - startMs));
  const progressRatio = totalMs > 0 ? elapsedMs / totalMs : 0;
  const accrued = totalProfit * progressRatio;
  const elapsedDays = Math.min(durationDays, Math.floor(elapsedMs / 86_400_000) + 1);

  return {
    accrued,
    totalProfit,
    dailyProfit,
    durationDays,
    elapsedDays,
    progressPct: Math.min(100, Math.max(0, progressRatio * 100)),
    totalPayout,
  };
}

/**
 * Formata um valor em Kz com decimais para o contador de ganhos diários em tempo real.
 */
export function formatKzLive(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  const formatted = safe.toLocaleString('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
  return `${formatted} Kz`;
}

/**
 * Devolve a hora e minuto actuais no fuso horário de Angola (Africa/Luanda, UTC+1).
 */
export function getLuandaTimeParts(date: Date = new Date()): {
  hour: number;
  minute: number;
  formatted: string;
} {
  try {
    const parts = new Intl.DateTimeFormat('pt-PT', {
      timeZone: 'Africa/Luanda',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const pad = (n: number) => String(n).padStart(2, '0');
    return { hour, minute, formatted: `${pad(hour)}:${pad(minute)}` };
  } catch {
    const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
    const luanda = new Date(utcMs + 3_600_000);
    const hour = luanda.getHours();
    const minute = luanda.getMinutes();
    const pad = (n: number) => String(n).padStart(2, '0');
    return { hour, minute, formatted: `${pad(hour)}:${pad(minute)}` };
  }
}

/**
 * Verifica se o horário actual (hora de Angola) está dentro da janela de levantamentos (19:00–20:00).
 */
export function isWithinWithdrawalWindow(date: Date = new Date()): boolean {
  const { hour } = getLuandaTimeParts(date);
  return hour >= WITHDRAWAL_START_HOUR && hour < WITHDRAWAL_END_HOUR;
}
