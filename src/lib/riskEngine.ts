import { CHALLENGE_SPECS } from '../data/propFirmData';
import { FundedAccount } from '../types/trading';

export interface AccountRiskLimits {
  drawdownType: 'Balance-Based' | 'Equity Trailing';
  highWaterMark: number;
  maxDailyLossDollar: number;
  dailyLossFloor: number;
  maxDrawdownAllowance: number;
  maxDrawdownFloor: number;
  effectiveHardStopFloor: number;
  maxAllowedLots: number;
}

export interface TradeRuleEvaluation {
  nextBalance: number;
  nextEquity: number;
  adjustedPnl: number;
  nextStatus: FundedAccount['status'];
  breached: boolean;
  autoClosed: boolean;
  breachReason?: string;
  lockedAt?: string;
  closeReason?: string;
}

export function computeAccountLimits(account: FundedAccount): AccountRiskLimits {
  const spec = CHALLENGE_SPECS[account.program] ?? CHALLENGE_SPECS['two-step'];
  const drawdownType = spec.drawdownType;

  const highWaterMark =
    drawdownType === 'Equity Trailing'
      ? Math.max(account.initialBalance, ...(account.equityHistory || [account.initialBalance]))
      : account.initialBalance;

  const maxDailyLossDollar = (account.initialBalance * account.dailyLossLimitPct) / 100;
  const dailyLossFloor = Math.max(0, account.dayStartBalance - maxDailyLossDollar);

  const maxDrawdownAllowance = (highWaterMark * account.maxDrawdownPct) / 100;
  const maxDrawdownFloor = Math.max(0, highWaterMark - maxDrawdownAllowance);

  const effectiveHardStopFloor = Math.max(dailyLossFloor, maxDrawdownFloor);
  const maxAllowedLots = Number(
    Math.min(50, Math.max(0.5, (account.initialBalance / 5000) * 1.5)).toFixed(2)
  );

  return {
    drawdownType,
    highWaterMark,
    maxDailyLossDollar,
    dailyLossFloor,
    maxDrawdownAllowance,
    maxDrawdownFloor,
    effectiveHardStopFloor,
    maxAllowedLots,
  };
}

export function evaluateTradeWithAutoRuleGuard(params: {
  account: FundedAccount;
  rawPnl: number;
  nextTradingDaysCount: number;
}): TradeRuleEvaluation {
  const { account, rawPnl, nextTradingDaysCount } = params;
  const limits = computeAccountLimits(account);

  const projectedBalance = Math.round(account.balance + rawPnl);
  const breachesDaily = projectedBalance <= limits.dailyLossFloor;
  const breachesMaxDrawdown = projectedBalance <= limits.maxDrawdownFloor;
  const breached = breachesDaily || breachesMaxDrawdown;

  if (breached) {
    // Auto-liquidate / stop out cleanly at the exact breached rule floor
    const stopOutBalance = Math.max(0, Math.round(limits.effectiveHardStopFloor));
    const adjustedPnl = stopOutBalance - account.balance;
    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const isDailyPrimary =
      breachesDaily && limits.dailyLossFloor >= limits.maxDrawdownFloor;

    const breachReason = isDailyPrimary
      ? `Daily Loss Limit (${account.dailyLossLimitPct}%) Exceeded — Trade Auto-Closed & Account Locked`
      : `Max Overall Drawdown (${account.maxDrawdownPct}%) Exceeded — Trade Auto-Closed & Account Locked`;

    return {
      nextBalance: stopOutBalance,
      nextEquity: stopOutBalance,
      adjustedPnl,
      nextStatus: 'Breached',
      breached: true,
      autoClosed: true,
      breachReason,
      lockedAt: nowStamp,
      closeReason: isDailyPrimary
        ? 'Auto-Closed: Daily Loss Limit'
        : 'Auto-Closed: Max Drawdown Limit',
    };
  }

  const finalBalance = Math.max(0, projectedBalance);
  const targetDollar =
    account.profitTargetPct !== null
      ? (account.initialBalance * account.profitTargetPct) / 100
      : null;

  const targetReached =
    targetDollar !== null &&
    finalBalance - account.initialBalance >= targetDollar &&
    nextTradingDaysCount >= account.minTradingDays;

  return {
    nextBalance: finalBalance,
    nextEquity: finalBalance,
    adjustedPnl: Math.round(rawPnl),
    nextStatus: targetReached ? 'Target Met' : 'Active',
    breached: false,
    autoClosed: false,
  };
}
