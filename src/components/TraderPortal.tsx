import { useEffect, useState, type FormEvent } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  LifeBuoy,
  Lock,
  LogIn,
  Play,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { AFFILIATE_TIERS, CHALLENGE_SPECS, COPY } from '../data/propFirmData';
import {
  advanceAccountStage,
  attachTicketAiReply,
  createSupportTicket,
  loadAccountTrades,
  loadUserKyc,
  recordTradeExecution,
  saveUserKyc,
  submitPayoutRequest,
} from '../lib/firestoreService';
import {
  askTraderAiSupervisor,
  requestAiSupportReply,
} from '../lib/aiSupervisorService';
import {
  computeAccountLimits,
  evaluateTradeWithAutoRuleGuard,
} from '../lib/riskEngine';
import {
  FundedAccount,
  KycProfile,
  Language,
  OpenPosition,
  PaymentOrder,
  PayoutMethod,
  PayoutRecord,
  SimulatedTrade,
  SiteConfig,
  SupportTicket,
} from '../types/trading';
import { PWAInstallButton } from './PWAInstallUI';

interface TraderPortalProps {
  lang: Language;
  user: User | null;
  siteConfig: SiteConfig;
  accounts: FundedAccount[];
  orders: PaymentOrder[];
  payouts: PayoutRecord[];
  tickets: SupportTicket[];
  activeAccountId: string;
  freeTrialClaimed: boolean;
  claimingTrial: boolean;
  onSignIn: () => void;
  onSelectAccount: (id: string) => void;
  onUpdateLocalAccount: (updated: FundedAccount) => void;
  onResetDemo: () => void;
  onBackToSite: () => void;
  onNewChallenge: () => void;
  onClaimFreeTrial: () => void;
  defaultTab?: 'terminal' | 'billing' | 'kyc';
}

function getUtcResetCountdown(): string {
  const now = new Date();
  const nextMidnightUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnightUtc - now.getTime()) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}h ${mins}m ${secs}s`;
}

const SYMBOLS: SimulatedTrade['symbol'][] = [
  'XAU/USD',
  'EUR/USD',
  'NAS100',
  'GBP/JPY',
  'BTC/USD',
];

const BASE_PRICES: Record<SimulatedTrade['symbol'], number> = {
  'XAU/USD': 2648.5,
  'EUR/USD': 1.0542,
  NAS100: 21180.0,
  'GBP/JPY': 192.4,
  'BTC/USD': 97420.0,
};

export function TraderPortal({
  lang,
  user,
  siteConfig,
  accounts,
  orders,
  payouts,
  tickets,
  activeAccountId,
  freeTrialClaimed,
  claimingTrial,
  onSignIn,
  onSelectAccount,
  onUpdateLocalAccount,
  onResetDemo,
  onBackToSite,
  onNewChallenge,
  onClaimFreeTrial,
  defaultTab = 'terminal',
}: TraderPortalProps) {
  const [portalTab, setPortalTab] = useState<'terminal' | 'billing' | 'kyc'>(defaultTab);
  const [utcResetCountdown, setUtcResetCountdown] = useState<string>(() =>
    getUtcResetCountdown()
  );
  const [symbol, setSymbol] = useState<SimulatedTrade['symbol']>('XAU/USD');
  const [side, setSide] = useState<'Buy' | 'Sell'>('Buy');
  const [lots, setLots] = useState<number>(1.0);
  const [busyTrade, setBusyTrade] = useState(false);

  // Live Open Position & Auto-Close Rule Guard state
  const [openPosition, setOpenPosition] = useState<OpenPosition | null>(null);
  const [autoFeed, setAutoFeed] = useState(false);
  const [tradeGuardNotice, setTradeGuardNotice] = useState<string>('');

  // Position Lot Size Calculator state
  const [riskPct, setRiskPct] = useState<number>(1.0);
  const [stopLossPips, setStopLossPips] = useState<number>(25);

  // Affiliate & certificate copy states
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedCertLink, setCopiedCertLink] = useState(false);

  // Live trades fetched from Firestore subcollection for signed-in accounts
  const [liveTrades, setLiveTrades] = useState<SimulatedTrade[] | null>(null);

  // Payout form state
  const [showPayoutForm, setShowPayoutForm] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>('bKash');
  const [payoutDestination, setPayoutDestination] = useState('');
  const [payoutAmountInput, setPayoutAmountInput] = useState('');
  const [payoutError, setPayoutError] = useState('');
  const [payoutSuccessMsg, setPayoutSuccessMsg] = useState('');
  const [payoutBusy, setPayoutBusy] = useState(false);

  // Certificate modal
  const [showCertificate, setShowCertificate] = useState(false);

  // KYC form state
  const [kycStatus, setKycStatus] = useState<KycProfile['kycStatus']>('unverified');
  const [kycFullName, setKycFullName] = useState(user?.displayName || '');
  const [kycCountry, setKycCountry] = useState('Bangladesh');
  const [kycIdType, setKycIdType] = useState<KycProfile['idType']>('NID');
  const [kycIdNumber, setKycIdNumber] = useState('');
  const [kycPayoutMethod, setKycPayoutMethod] = useState<PayoutMethod>('bKash');
  const [kycDestination, setKycDestination] = useState('');
  const [kycSavedMsg, setKycSavedMsg] = useState('');
  const [kycError, setKycError] = useState('');

  // Support Ticket form state
  const [tktCategory, setTktCategory] = useState<SupportTicket['category']>('Payout');
  const [tktSubject, setTktSubject] = useState('');
  const [tktMessage, setTktMessage] = useState('');
  const [tktBusy, setTktBusy] = useState(false);
  const [tktStatusMsg, setTktStatusMsg] = useState('');
  const [tktError, setTktError] = useState('');

  // AK AI Supervisor Q&A state
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');

  const t = COPY[lang].portal;
  const account = accounts.find((a) => a.id === activeAccountId) ?? accounts[0];

  useEffect(() => {
    setPortalTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    const id = setInterval(() => {
      setUtcResetCountdown(getUtcResetCountdown());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setOpenPosition(null);
    setAutoFeed(false);
    setTradeGuardNotice('');
    if (!user || !account) {
      setLiveTrades(null);
      return;
    }
    let cancelled = false;
    void loadAccountTrades(account.id, user.uid).then((list) => {
      if (!cancelled) setLiveTrades(list);
    });
    return () => {
      cancelled = true;
    };
  }, [user, account?.id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void loadUserKyc(user.uid).then((kyc) => {
      if (cancelled || !kyc) return;
      setKycStatus(kyc.kycStatus);
      setKycFullName(kyc.fullName);
      setKycCountry(kyc.country);
      setKycIdType(kyc.idType);
      setKycIdNumber(kyc.idNumber);
      setKycPayoutMethod(kyc.defaultPayoutMethod);
      setKycDestination(kyc.payoutDestination);
      setPayoutMethod(kyc.defaultPayoutMethod);
      setPayoutDestination(kyc.payoutDestination);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const formatUsd = (v: number) =>
    `${v < 0 ? '-' : ''}$${Math.abs(Math.round(v)).toLocaleString('en-US')}`;

  if (!account) {
    return (
      <section className="max-w-[900px] mx-auto px-6 py-16 text-center space-y-6">
        <h1 className="text-2xl font-bold text-[#F8FAFC]">{t.headerTitle}</h1>
        <p className="text-sm text-[#94A3B8]">
          {lang === 'bn'
            ? 'আপনার লাইভ অ্যাকাউন্টে এখনো কোনো চ্যালেঞ্জ সক্রিয় নেই। $১০,০০০ ফ্রি ট্রায়াল অথবা $২০ স্পেশাল দিয়ে শুরু করুন।'
            : 'You do not have an active account yet. Claim your one-time $10,000 Free Trial or start from $20.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {siteConfig.allowFreeTrial && !freeTrialClaimed && (
            <button
              type="button"
              disabled={claimingTrial}
              onClick={onClaimFreeTrial}
              className="px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-sm font-semibold cursor-pointer"
            >
              {claimingTrial ? 'Activating...' : COPY[lang].hero.freeTrialCta}
            </button>
          )}
          <button
            type="button"
            onClick={onNewChallenge}
            className="px-5 py-2.5 rounded-lg border border-emerald-400/50 text-emerald-300 text-sm font-semibold cursor-pointer"
          >
            {t.newChallengeBtn}
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="px-5 py-2.5 rounded-lg border border-[#1E2633] text-[#CBD5E1] text-sm font-medium cursor-pointer"
          >
            {t.backToSite}
          </button>
        </div>
      </section>
    );
  }

  const displayedTrades = user && liveTrades !== null ? liveTrades : account.trades;
  const displayedPayouts = user
    ? payouts.filter((p) => p.accountId === account.id)
    : account.payouts;
  const linkedOrder = user
    ? orders.find((o) => o.id === account.orderId)
    : undefined;
  const depositBlocked = Boolean(
    linkedOrder && linkedOrder.paymentStatus !== 'verified'
  );

  // FTMO-style Performance Analytics & FundedNext Consistency Telemetry
  const winningTrades = displayedTrades.filter((tr) => tr.pnl > 0);
  const losingTrades = displayedTrades.filter((tr) => tr.pnl < 0);
  const grossProfit = winningTrades.reduce((sum, tr) => sum + tr.pnl, 0);
  const grossLoss = Math.abs(losingTrades.reduce((sum, tr) => sum + tr.pnl, 0));
  const netRealizedProfit = displayedTrades.reduce((sum, tr) => sum + tr.pnl, 0);
  const winRatePct =
    displayedTrades.length > 0
      ? Math.round((winningTrades.length / displayedTrades.length) * 100)
      : 0;
  const profitFactorLabel =
    grossLoss > 0
      ? (grossProfit / grossLoss).toFixed(2)
      : grossProfit > 0
        ? '∞'
        : '0.00';
  const avgWinUsd =
    winningTrades.length > 0 ? Math.round(grossProfit / winningTrades.length) : 0;
  const avgLossUsd =
    losingTrades.length > 0 ? Math.round(grossLoss / losingTrades.length) : 0;
  const dailyProfitMap = displayedTrades.reduce<Record<string, number>>((acc, tr) => {
    const dayKey = (tr.closedAt || tr.openedAt || 'Today').slice(0, 10);
    acc[dayKey] = (acc[dayKey] || 0) + tr.pnl;
    return acc;
  }, {});
  const maxDayProfit = Math.max(0, ...Object.values(dailyProfitMap));
  const bestDaySharePct =
    netRealizedProfit > 0
      ? Math.min(100, Math.round((maxDayProfit / netRealizedProfit) * 100))
      : 0;
  const consistencyOk = bestDaySharePct <= 40;

  const limits = computeAccountLimits(account);
  const liveEquity =
    account.status === 'Breached'
      ? account.equity
      : Math.max(0, Math.round(account.balance + (openPosition?.floatingPnl ?? 0)));

  const maxDailyLossDollar = limits.maxDailyLossDollar;
  const dailyLossUsed = Math.max(0, account.dayStartBalance - liveEquity);
  const dailyLossPctUsed = Math.min(100, (dailyLossUsed / maxDailyLossDollar) * 100);

  const maxDrawdownFloor = limits.maxDrawdownFloor;
  const maxDrawdownAllowance = limits.maxDrawdownAllowance;
  const drawdownRemaining = Math.max(0, liveEquity - maxDrawdownFloor);
  const drawdownUsedPct = Math.min(
    100,
    ((maxDrawdownAllowance - drawdownRemaining) / Math.max(1, maxDrawdownAllowance)) * 100
  );

  const targetDollar =
    account.profitTargetPct !== null
      ? (account.initialBalance * account.profitTargetPct) / 100
      : null;
  const currentProfit = account.balance - account.initialBalance;
  const profitProgressPct =
    targetDollar !== null
      ? Math.max(0, Math.min(100, (currentProfit / targetDollar) * 100))
      : 100;

  const withdrawableSplit =
    account.stage === 'Funded' && currentProfit > 0 && account.status !== 'Breached'
      ? Math.floor((currentProfit * account.profitSplitPct) / 100)
      : 0;
  const pendingPayoutTotal = displayedPayouts
    .filter((p) => p.status === 'Processing')
    .reduce((sum, p) => sum + p.amount, 0);
  const availableWithdrawable = Math.max(0, withdrawableSplit - pendingPayoutTotal);

  // Position Calculator math ($10 per pip per 1.00 standard lot on FX majors)
  const riskAmountUsd = (account.balance * riskPct) / 100;
  const recommendedLots = Number(
    Math.max(0.01, riskAmountUsd / (Math.max(1, stopLossPips) * 10)).toFixed(2)
  );

  const commitTradeClosure = async (params: {
    sym: SimulatedTrade['symbol'];
    tradeSide: 'Buy' | 'Sell';
    tradeLots: number;
    entryPrice: number;
    exitPrice: number;
    rawPnl: number;
    ticket?: string;
    openedAt?: string;
  }) => {
    if (account.status === 'Breached' || busyTrade) return;

    const newTradingDays = account.tradingDaysCount + 1;
    const evalResult = evaluateTradeWithAutoRuleGuard({
      account,
      rawPnl: params.rawPnl,
      nextTradingDaysCount: newTradingDays,
    });

    const now = new Date();
    const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;

    const newTrade: SimulatedTrade = {
      id: `tr-${Date.now()}`,
      ticket: params.ticket || `#${Math.floor(9482000 + Math.random() * 9000)}`,
      symbol: params.sym,
      side: params.tradeSide,
      lots: params.tradeLots,
      entryPrice: params.entryPrice,
      exitPrice: params.exitPrice,
      pnl: evalResult.adjustedPnl,
      autoClosed: evalResult.autoClosed,
      closeReason: evalResult.closeReason,
      openedAt: params.openedAt || stamp,
      closedAt: stamp,
    };

    const nextHistory = [...account.equityHistory, evalResult.nextBalance].slice(-100);

    if (evalResult.breached && evalResult.breachReason) {
      setAutoFeed(false);
      setOpenPosition(null);
      setTradeGuardNotice(
        lang === 'bn'
          ? `রুলস অতিক্রম করায় ট্রেড অটোমেটিক ক্লোজ ও অ্যাকাউন্ট লক করা হয়েছে: ${evalResult.breachReason}`
          : `Auto-Close & Lock Triggered: ${evalResult.breachReason}`
      );
    }

    if (user) {
      setBusyTrade(true);
      try {
        await recordTradeExecution({
          uid: user.uid,
          accountId: account.id,
          trade: newTrade,
          nextBalance: evalResult.nextBalance,
          nextEquity: evalResult.nextEquity,
          nextStatus: evalResult.nextStatus,
          nextTradingDaysCount: newTradingDays,
          nextEquityHistory: nextHistory,
          breachReason: evalResult.breachReason,
          lockedAt: evalResult.lockedAt,
        });
        setLiveTrades((prev) => [newTrade, ...(prev || [])]);
      } finally {
        setBusyTrade(false);
      }
    } else {
      onUpdateLocalAccount({
        ...account,
        balance: evalResult.nextBalance,
        equity: evalResult.nextEquity,
        status: evalResult.nextStatus,
        tradingDaysCount: newTradingDays,
        equityHistory: nextHistory,
        breachReason: evalResult.breachReason,
        lockedAt: evalResult.lockedAt,
        trades: [newTrade, ...account.trades],
      });
    }
  };

  const handleOpenLivePosition = () => {
    if (account.status === 'Breached' || busyTrade || openPosition) return;
    setTradeGuardNotice('');

    if (lots > limits.maxAllowedLots) {
      setTradeGuardNotice(
        lang === 'bn'
          ? `সর্বোচ্চ লট লিমিট (${limits.maxAllowedLots.toFixed(2)} Lots) অতিক্রম করা যাবে না।`
          : `Order rejected: Maximum allowed position size for this account is ${limits.maxAllowedLots.toFixed(2)} Lots.`
      );
      return;
    }

    const entry = BASE_PRICES[symbol];
    const now = new Date();
    const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;

    setOpenPosition({
      id: `pos-${Date.now()}`,
      ticket: `#${Math.floor(9482000 + Math.random() * 9000)}`,
      symbol,
      side,
      lots,
      entryPrice: entry,
      currentPrice: entry,
      floatingPnl: 0,
      openedAt: stamp,
    });
  };

  const applyMarketMove = (pctStep: number) => {
    if (!openPosition || account.status === 'Breached' || busyTrade) return;

    const pnlDelta = Math.round(
      account.initialBalance * pctStep * Math.max(0.5, openPosition.lots)
    );
    const nextFloatingPnl = openPosition.floatingPnl + pnlDelta;
    const decimals = openPosition.symbol === 'EUR/USD' ? 4 : 2;
    const priceRatio =
      openPosition.side === 'Buy' ? pctStep * 0.45 : -pctStep * 0.45;
    const nextPrice = Number(
      Math.max(0.0001, openPosition.currentPrice * (1 + priceRatio)).toFixed(decimals)
    );
    const projectedEquity = Math.round(account.balance + nextFloatingPnl);

    // AUTO-CLOSE & ACCOUNT LOCK GUARD: checks live floating equity against hard stop floor
    if (projectedEquity <= limits.effectiveHardStopFloor) {
      const closingPos = {
        ...openPosition,
        currentPrice: nextPrice,
        floatingPnl: nextFloatingPnl,
      };
      setAutoFeed(false);
      setOpenPosition(null);
      void commitTradeClosure({
        sym: closingPos.symbol,
        tradeSide: closingPos.side,
        tradeLots: closingPos.lots,
        entryPrice: closingPos.entryPrice,
        exitPrice: closingPos.currentPrice,
        rawPnl: closingPos.floatingPnl,
        ticket: closingPos.ticket,
        openedAt: closingPos.openedAt,
      });
      return;
    }

    setOpenPosition({
      ...openPosition,
      currentPrice: nextPrice,
      floatingPnl: nextFloatingPnl,
    });
  };

  useEffect(() => {
    if (!autoFeed || !openPosition || account.status === 'Breached' || busyTrade) {
      return;
    }
    const timer = setInterval(() => {
      // Simulate realistic intraday tick (+0.45% to -0.65%)
      const randomStep = (Math.random() - 0.54) * 0.014;
      applyMarketMove(randomStep);
    }, 1500);
    return () => clearInterval(timer);
  }, [autoFeed, openPosition, account.status, busyTrade]);

  const handleCloseLivePosition = async () => {
    if (!openPosition || busyTrade) return;
    const pos = openPosition;
    setAutoFeed(false);
    setOpenPosition(null);
    await commitTradeClosure({
      sym: pos.symbol,
      tradeSide: pos.side,
      tradeLots: pos.lots,
      entryPrice: pos.entryPrice,
      exitPrice: pos.currentPrice,
      rawPnl: pos.floatingPnl,
      ticket: pos.ticket,
      openedAt: pos.openedAt,
    });
  };

  const handleSimulateTrade = async (isWin: boolean) => {
    if (account.status === 'Breached' || busyTrade) return;
    setTradeGuardNotice('');

    if (lots > limits.maxAllowedLots) {
      setTradeGuardNotice(
        lang === 'bn'
          ? `সর্বোচ্চ লট লিমিট (${limits.maxAllowedLots.toFixed(2)} Lots) অতিক্রম করা যাবে না।`
          : `Order rejected: Maximum allowed position size is ${limits.maxAllowedLots.toFixed(2)} Lots.`
      );
      return;
    }

    const pctImpact = isWin ? 0.015 : -0.01;
    const lotFactor = Math.min(2.5, Math.max(0.5, lots));
    const rawPnl = Math.round(account.initialBalance * pctImpact * (0.7 + lotFactor * 0.3));

    const entry = BASE_PRICES[symbol];
    const deltaRatio = isWin
      ? side === 'Buy'
        ? 0.0045
        : -0.0045
      : side === 'Buy'
        ? -0.003
        : 0.003;
    const decimals = symbol === 'EUR/USD' ? 4 : 2;
    const exit = Number((entry * (1 + deltaRatio)).toFixed(decimals));

    await commitTradeClosure({
      sym: symbol,
      tradeSide: side,
      tradeLots: lots,
      entryPrice: entry,
      exitPrice: exit,
      rawPnl,
    });
  };

  const handleAdvanceStage = async () => {
    if (account.status !== 'Target Met' || account.program === 'free-trial') return;
    const spec = CHALLENGE_SPECS[account.program];
    const phase2Target =
      siteConfig.programRules[account.program]?.phase2TargetPct ?? spec.phase2TargetPct;
    const nextStage: FundedAccount['stage'] =
      account.stage === 'Phase 1' && phase2Target !== null
        ? 'Phase 2'
        : 'Funded';
    const nextTargetPct = nextStage === 'Phase 2' ? phase2Target : null;

    if (user) {
      await advanceAccountStage({
        accountId: account.id,
        nextStage,
        initialBalance: account.initialBalance,
        nextTargetPct,
      });
    } else {
      onUpdateLocalAccount({
        ...account,
        stage: nextStage,
        status: 'Active',
        balance: account.initialBalance,
        equity: account.initialBalance,
        dayStartBalance: account.initialBalance,
        profitTargetPct: nextTargetPct,
        tradingDaysCount: 0,
        equityHistory: [account.initialBalance],
      });
    }
  };

  const handleRequestPayout = async (e: FormEvent) => {
    e.preventDefault();
    setPayoutSuccessMsg('');

    if (!siteConfig.payoutsEnabled) {
      setPayoutError(
        lang === 'bn'
          ? 'বর্তমানে অ্যাডমিন কর্তৃক পেআউট অনুরোধ সাময়িকভাবে বন্ধ রয়েছে।'
          : 'Payout requests are temporarily paused by Admin.'
      );
      return;
    }

    if (siteConfig.requireKycForPayout && user && kycStatus !== 'verified') {
      setPayoutError(
        lang === 'bn'
          ? 'পেআউট করার পূর্বে অ্যাডমিন থেকে আপনার KYC ভেরিফিকেশন সম্পন্ন থাকতে হবে।'
          : 'Verified KYC is required before requesting a payout.'
      );
      return;
    }

    const amount = Number(payoutAmountInput);
    if (!Number.isFinite(amount) || amount < 50) {
      setPayoutError(lang === 'bn' ? 'ন্যূনতম পেআউট $৫০।' : 'Minimum payout is $50.');
      return;
    }
    if (amount > availableWithdrawable) {
      setPayoutError(
        lang === 'bn'
          ? `সর্বোচ্চ উত্তোলনযোগ্য পরিমাণ $${availableWithdrawable.toLocaleString('en-US')}`
          : `Maximum available share is $${availableWithdrawable.toLocaleString('en-US')}`
      );
      return;
    }
    if (payoutDestination.trim().length < 4) {
      setPayoutError(
        lang === 'bn'
          ? 'পেআউট নম্বর বা ওয়ালেট ঠিকানা দিন।'
          : 'Please enter a payout destination address or number.'
      );
      return;
    }

    setPayoutError('');

    if (user) {
      setPayoutBusy(true);
      try {
        await submitPayoutRequest({
          uid: user.uid,
          account,
          amountUsd: Math.round(amount),
          method: payoutMethod,
          destination: payoutDestination,
        });
      } finally {
        setPayoutBusy(false);
      }
    } else {
      const newRecord: PayoutRecord = {
        id: `pay-${Date.now()}`,
        amount: Math.round(amount),
        method: payoutMethod,
        destination: payoutDestination,
        status: 'Processing',
        requestedAt: new Date().toISOString().slice(0, 10),
        reference: `REQ-${Math.floor(10000 + Math.random() * 89999)}`,
      };
      onUpdateLocalAccount({
        ...account,
        payouts: [newRecord, ...account.payouts],
      });
    }

    setShowPayoutForm(false);
    setPayoutAmountInput('');
    setPayoutSuccessMsg(
      lang === 'bn'
        ? 'পেআউট অনুরোধ জমা হয়েছে (Admin রিভিউ ও সেটেলমেন্টের জন্য অপেক্ষমাণ)। অ্যাডমিন অনুমোদন করলে ব্যালেন্স সমন্বয় ও পেমেন্ট সম্পন্ন হবে।'
        : 'Payout request submitted (Processing). Final approval and settlement are handled exclusively by Admin.'
    );
  };

  const handleSaveKyc = async (e: FormEvent) => {
    e.preventDefault();
    setKycError('');
    setKycSavedMsg('');

    if (!user) {
      onSignIn();
      return;
    }

    if (kycFullName.trim().length < 2 || kycIdNumber.trim().length < 4 || kycDestination.trim().length < 4) {
      setKycError(
        lang === 'bn'
          ? 'সবগুলো KYC ও পেআউট তথ্য সঠিকভাবে পূরণ করুন।'
          : 'Please complete all required KYC and payout destination fields.'
      );
      return;
    }

    await saveUserKyc(user.uid, {
      email: user.email || '',
      fullName: kycFullName,
      country: kycCountry,
      idType: kycIdType,
      idNumber: kycIdNumber,
      defaultPayoutMethod: kycPayoutMethod,
      payoutDestination: kycDestination,
    });
    setKycStatus('pending');
    setPayoutMethod(kycPayoutMethod);
    setPayoutDestination(kycDestination);
    setKycSavedMsg(
      lang === 'bn'
        ? 'আপনার KYC তথ্য লাইভ ডাটাবেজে সংরক্ষিত হয়েছে (রিভিউ পেন্ডিং)।'
        : 'KYC verification profile saved to live database (Pending review).'
    );
  };

  const buildAiAccountSummary = () => ({
    accountNumber: account.accountNumber,
    program: account.program,
    stage: account.stage,
    status: account.status,
    initialBalance: account.initialBalance,
    balance: account.balance,
    equity: liveEquity,
    dailyLossLimitUsd: maxDailyLossDollar,
    dailyLossUsedUsd: dailyLossUsed,
    maxDrawdownFloorUsd: maxDrawdownFloor,
    effectiveHardStopFloorUsd: limits.effectiveHardStopFloor,
    maxAllowedLots: limits.maxAllowedLots,
    payoutCadenceDays: account.payoutCadenceDays,
    profitSplitPct: account.profitSplitPct,
    tradingDaysCount: account.tradingDaysCount,
    minTradingDays: account.minTradingDays,
  });

  const handleAskAiSupervisor = async (presetQuestion?: string) => {
    const queryText = (presetQuestion ?? aiQuestion).trim();
    if (queryText.length < 2 || aiBusy) return;
    setAiError('');
    setAiBusy(true);
    try {
      const res = await askTraderAiSupervisor({
        lang,
        message: queryText,
        accountSummary: buildAiAccountSummary(),
      });
      setAiReply(res.reply);
      if (!presetQuestion) setAiQuestion('');
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'AI সুপারভাইজার থেকে উত্তর পাওয়া যায়নি।'
            : 'Failed to reach AI supervisor.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmitTicket = async (e: FormEvent) => {
    e.preventDefault();
    setTktError('');
    setTktStatusMsg('');

    if (!user) {
      onSignIn();
      return;
    }

    if (tktSubject.trim().length < 3 || tktMessage.trim().length < 5) {
      setTktError(
        lang === 'bn'
          ? 'অনুগ্রহ করে বিষয় এবং বিস্তারিত বার্তা লিখুন।'
          : 'Please enter both a subject and a detailed message.'
      );
      return;
    }

    setTktBusy(true);
    try {
      const subjectSnapshot = tktSubject;
      const categorySnapshot = tktCategory;
      const messageSnapshot = tktMessage;

      const ticketId = await createSupportTicket({
        uid: user.uid,
        traderName: user.displayName || user.email || 'Trader',
        subject: subjectSnapshot,
        category: categorySnapshot,
        message: messageSnapshot,
      });

      let aiAnswered = false;
      let needsAdmin = false;
      try {
        const aiRes = await requestAiSupportReply({
          lang,
          category: categorySnapshot,
          subject: subjectSnapshot,
          message: messageSnapshot,
          accountSummary: buildAiAccountSummary(),
        });
        await attachTicketAiReply(ticketId, aiRes.reply);
        aiAnswered = true;
        needsAdmin = aiRes.needsHumanAdmin;
      } catch {
        // Ticket is already safely persisted in Firestore even if AI reply is unavailable
      }

      setTktSubject('');
      setTktMessage('');
      setTktStatusMsg(
        aiAnswered
          ? needsAdmin
            ? lang === 'bn'
              ? 'টিকিট জমা হয়েছে ও AK AI Supervisor তাৎক্ষণিক উত্তর দিয়েছে (চূড়ান্ত অনুমোদনের জন্য অ্যাডমিন কিউতে রাখা হয়েছে)।'
              : 'Ticket saved with instant AK AI Supervisor guidance (queued for human Admin confirmation).'
            : lang === 'bn'
              ? 'টিকিট জমা হয়েছে এবং AK AI Supervisor তাৎক্ষণিক রুলস অনুযায়ী উত্তর দিয়েছে।'
              : 'Ticket saved and answered immediately by AK AI Supervisor.'
          : lang === 'bn'
            ? 'আপনার সাপোর্ট টিকিট জমা হয়েছে। অ্যাডমিন ডেস্ক থেকে শীঘ্রই উত্তর পাবেন।'
            : 'Support ticket submitted to the desk.'
      );
    } finally {
      setTktBusy(false);
    }
  };

  const affiliateLink = `${window.location.origin}/?ref=${
    user ? user.uid.slice(0, 8).toUpperCase() : 'AK10'
  }`;

  const chartPoints = account.equityHistory;
  const targetLineVal =
    targetDollar !== null
      ? account.initialBalance + targetDollar
      : account.initialBalance * 1.08;
  const minVal = Math.min(maxDrawdownFloor, ...chartPoints) * 0.995;
  const maxVal = Math.max(targetLineVal, ...chartPoints) * 1.005;
  const range = Math.max(1, maxVal - minVal);
  const svgW = 720;
  const svgH = 220;
  const padX = 16;
  const padY = 18;
  const toY = (val: number) =>
    svgH - padY - ((val - minVal) / range) * (svgH - padY * 2);

  const polylinePoints = chartPoints
    .map((val, i) => {
      const x =
        chartPoints.length === 1
          ? svgW / 2
          : padX + (i / (chartPoints.length - 1)) * (svgW - padX * 2);
      const y = toY(val);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const statusTone =
    account.status === 'Breached'
      ? 'text-rose-400 border-rose-500/40 bg-rose-500/10'
      : account.status === 'Target Met'
        ? 'text-emerald-300 border-emerald-400/50 bg-emerald-500/15'
        : 'text-emerald-400 border-[#1E2633] bg-[#141B24]';

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-8">
      {!user && (
        <div className="rounded-xl border border-emerald-500/30 bg-[#11161D] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-[#F8FAFC]">
              {lang === 'bn'
                ? 'ডেমো প্রিভিউ মোড — লাইভ ডাটাবেজ ও ফ্রি $10K ট্রায়াল পেতে সাইন-ইন করুন'
                : 'Preview Mode — Sign in with Google to save accounts or claim your Free $10,000 Trial'}
            </div>
            <p className="text-xs text-[#8B98A9]">
              {lang === 'bn'
                ? 'সাইন-ইন করলে ১-বার ফ্রি $১০,০০০ ডেমো ট্রায়াল, $২০ চ্যালেঞ্জ অর্ডার, KYC ও সাপোর্ট টিকিট সংরক্ষিত থাকবে।'
                : 'Signing in unlocks your one-time $10,000 Free Demo Trial, live challenge persistence, KYC, and support desk.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{COPY[lang].utilityBar.signIn}</span>
          </button>
        </div>
      )}

      {/* Top Workspace Control Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#1E2633]">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B98A9] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.backToSite}</span>
            </button>
            <span className="text-[#334155]">·</span>
            <span className="text-xs font-mono-tabular text-[#94A3B8]">
              {account.accountNumber} · {account.platform}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {t.headerTitle}
          </h1>
          <p className="text-xs text-[#8B98A9]">{t.headerDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label={t.accountSelect}
            value={account.id}
            onChange={(e) => onSelectAccount(e.target.value)}
            className="px-3 py-2 text-xs font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400 cursor-pointer"
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.accountNumber} (${(acc.initialBalance / 1000).toFixed(0)}K ·{' '}
                {acc.stage})
              </option>
            ))}
          </select>

          {siteConfig.allowFreeTrial && !freeTrialClaimed && (
            <button
              type="button"
              disabled={claimingTrial}
              onClick={onClaimFreeTrial}
              className="px-3.5 py-2 text-xs font-semibold text-emerald-300 bg-[#11161D] hover:bg-[#1A222D] border border-emerald-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {claimingTrial ? 'Activating...' : COPY[lang].hero.freeTrialCta}
            </button>
          )}

          {!user && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#CBD5E1] bg-[#11161D] hover:bg-[#1A222D] border border-[#1E2633] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.resetBtn}</span>
            </button>
          )}

          <PWAInstallButton
            lang={lang}
            variant="portal"
            brandName={siteConfig.brandName}
            appDownloadUrl={siteConfig.appDownloadUrl}
          />

          <button
            type="button"
            onClick={onNewChallenge}
            className="px-4 py-2 text-xs font-semibold text-[#062419] bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.newChallengeBtn}
          </button>
        </div>
      </div>

      {/* Portal Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#11161D] border border-[#1E2633] rounded-lg w-fit">
        {(
          [
            { id: 'terminal', label: t.tabs.terminal },
            { id: 'billing', label: t.tabs.billing },
            { id: 'kyc', label: t.tabs.kyc },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPortalTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              portalTab === tab.id
                ? 'bg-[#1E2633] text-[#F8FAFC]'
                : 'text-[#8B98A9] hover:text-[#CBD5E1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {portalTab === 'terminal' && (
        <>
          {/* Account Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1E2633] bg-[#11161D] px-5 py-4">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="text-xs text-[#8B98A9]">{t.stageLabels[account.stage]}</div>
                <div className="text-lg font-bold text-[#F8FAFC] mt-0.5">
                  {account.traderName}
                </div>
              </div>
              <div className="h-8 w-px bg-[#1E2633] hidden sm:block" />
              <div>
                <div className="text-xs text-[#8B98A9]">{t.metrics.balance}</div>
                <div className="text-lg font-bold font-mono-tabular text-[#F8FAFC] mt-0.5">
                  {formatUsd(account.balance)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#8B98A9]">{t.metrics.equity}</div>
                <div
                  className={`text-lg font-bold font-mono-tabular mt-0.5 ${
                    liveEquity < account.balance ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {formatUsd(liveEquity)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 ${statusTone}`}
              >
                {account.status === 'Breached' && <Lock className="w-3.5 h-3.5" />}
                <span>{t.statusLabels[account.status]}</span>
              </div>

              {account.stage === 'Funded' && account.status !== 'Breached' && (
                <button
                  type="button"
                  onClick={() => setShowCertificate(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2B3748] bg-[#141B24] hover:bg-[#1E2633] text-[#CBD5E1] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.certificateBtn}</span>
                </button>
              )}

              {account.status === 'Target Met' && account.program !== 'free-trial' && (
                <button
                  type="button"
                  onClick={() => void handleAdvanceStage()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t.advanceBtn}</span>
                </button>
              )}

              {account.stage === 'Free Trial' && account.status === 'Target Met' && (
                <button
                  type="button"
                  onClick={onNewChallenge}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>{lang === 'bn' ? '$২০ স্পেশাল দিয়ে রিয়েল শুরু করুন' : 'Start $20 Special Challenge'}</span>
                </button>
              )}

              {account.stage === 'Funded' &&
                account.status !== 'Breached' &&
                siteConfig.payoutsEnabled &&
                availableWithdrawable >= 50 && (
                <button
                  type="button"
                  onClick={() => {
                    setPayoutAmountInput(String(availableWithdrawable));
                    setShowPayoutForm((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>{t.payoutBtn}</span>
                </button>
              )}
            </div>
          </div>

          {payoutSuccessMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              {payoutSuccessMsg}
            </div>
          )}

          {account.status === 'Breached' && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-rose-300">
                    {lang === 'bn'
                      ? 'অ্যাকাউন্ট লক করা হয়েছে — রুলস ভঙ্গের কারণে ট্রেড অটো-ক্লোজ হয়েছে'
                      : 'Trading Locked — Active Trades Auto-Closed on Rule Breach'}
                  </div>
                  <p className="text-xs text-[#CBD5E1]">
                    {account.breachReason ||
                      (lang === 'bn'
                        ? 'দৈনিক বা সর্বোচ্চ ড্রডাউন সীমা অতিক্রম করায় সিস্টেম স্বয়ংক্রিয়ভাবে ট্রেড ক্লোজ ও অ্যাকাউন্ট লক করেছে।'
                        : 'Account exceeded daily loss or maximum drawdown threshold; positions were liquidated at the stop-out floor.')}
                    {account.lockedAt ? ` · Locked at ${account.lockedAt}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onNewChallenge}
                className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'bn' ? 'নতুন চ্যালেঞ্জ শুরু করুন ($২০)' : 'Start New Challenge'}
              </button>
            </div>
          )}

          {depositBlocked && linkedOrder && account.status !== 'Breached' && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 flex items-start gap-3 text-xs text-amber-200">
              <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-amber-300">
                  {linkedOrder.paymentStatus === 'refunded'
                    ? lang === 'bn'
                      ? 'ডিপোজিট রিফান্ড করা হয়েছে — ট্রেডিং স্থগিত'
                      : 'Deposit Refunded — Trading Suspended'
                    : lang === 'bn'
                      ? 'ডিপোজিট যাচাইকরণ অপেক্ষমাণ (Pending Review)'
                      : 'Deposit Verification Pending — Trading Held'}
                </div>
                <p className="text-[#CBD5E1]">
                  {linkedOrder.paymentStatus === 'refunded'
                    ? lang === 'bn'
                      ? `পেমেন্ট অর্ডার (${linkedOrder.gatewayReference}) রিফান্ড হিসেবে চিহ্নিত হওয়ায় এই অ্যাকাউন্টে নতুন ট্রেড বন্ধ রয়েছে।`
                      : `Order ${linkedOrder.gatewayReference} is marked refunded; trading on this account is paused.`
                    : lang === 'bn'
                      ? `আপনার প্রদত্ত ${linkedOrder.paymentMethod} রেফারেন্স (${linkedOrder.gatewayReference}) অ্যাডমিন/AI রিভিউ সম্পন্ন হওয়ামাত্রই ট্রেডিং আনলক হবে।`
                      : `Your ${linkedOrder.paymentMethod} deposit reference (${linkedOrder.gatewayReference}) is awaiting verification. Trading unlocks automatically once verified.`}
                </p>
              </div>
            </div>
          )}

          {tradeGuardNotice && account.status !== 'Breached' && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{tradeGuardNotice}</span>
            </div>
          )}

          {showPayoutForm && (
            <form
              onSubmit={(e) => void handleRequestPayout(e)}
              className="rounded-xl border border-emerald-500/40 bg-[#11161D] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    {t.payoutModalTitle}
                  </h2>
                  <p className="text-[11px] text-[#8B98A9] mt-0.5">
                    {lang === 'bn'
                      ? 'পেআউট অনুমোদন ও পেমেন্ট শুধুমাত্র অ্যাডমিনের মাধ্যমে সম্পন্ন হয়।'
                      : 'Final payout approval and settlement are strictly Admin-only.'}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-emerald-400">
                  Available: {formatUsd(availableWithdrawable)} ({account.profitSplitPct}% split · Every {account.payoutCadenceDays} days)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {t.payoutModalAmount}
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={availableWithdrawable}
                    value={payoutAmountInput}
                    onChange={(e) => setPayoutAmountInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Method</label>
                  <select
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
                    className="w-full px-3 py-2 text-sm bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  >
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="USDT (BEP20)">USDT (BEP20)</option>
                    <option value="USDT (TRC20)">USDT (TRC20)</option>
                    <option value="Wise">Wise</option>
                    <option value="Bank Wire">Bank Wire</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">
                    {lang === 'bn' ? 'নম্বর / ওয়ালেট ঠিকানা' : 'Account / Wallet'}
                  </label>
                  <input
                    type="text"
                    value={payoutDestination}
                    onChange={(e) => setPayoutDestination(e.target.value)}
                    placeholder="018... / BEP20 (0x...)"
                    className="w-full px-3 py-2 text-sm bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={payoutBusy}
                  className="py-2.5 px-4 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-[#062419] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {payoutBusy ? 'Submitting...' : t.payoutModalSubmit}
                </button>
              </div>
              {payoutError && <p className="text-xs text-rose-400">{payoutError}</p>}
            </form>
          )}

          {/* 4 Risk & Objective Meters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[#8B98A9]">
                <span>{t.metrics.dailyLoss}</span>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  00:00 UTC: {utcResetCountdown}
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span className="text-base font-bold text-[#F8FAFC]">
                  {formatUsd(dailyLossUsed)}
                </span>
                <span className="text-xs text-[#8B98A9]">
                  / {formatUsd(maxDailyLossDollar)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#1E2633] overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    dailyLossPctUsed > 75 ? 'bg-rose-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${dailyLossPctUsed}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-4 space-y-2.5">
              <div className="text-xs text-[#8B98A9]">{t.metrics.maxDrawdown}</div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span className="text-base font-bold text-[#F8FAFC]">
                  {formatUsd(drawdownRemaining)}
                </span>
                <span className="text-xs text-[#8B98A9]">
                  Floor {formatUsd(maxDrawdownFloor)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#1E2633] overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    drawdownUsedPct > 75 ? 'bg-rose-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${100 - drawdownUsedPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-4 space-y-2.5">
              <div className="text-xs text-[#8B98A9]">
                {targetDollar !== null ? t.metrics.profitTarget : t.metrics.withdrawable}
              </div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span className="text-base font-bold text-emerald-400">
                  {targetDollar !== null
                    ? formatUsd(currentProfit)
                    : formatUsd(availableWithdrawable)}
                </span>
                <span className="text-xs text-[#8B98A9]">
                  {targetDollar !== null
                    ? `/ ${formatUsd(targetDollar)}`
                    : `${account.profitSplitPct}% split`}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#1E2633] overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${profitProgressPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-4 space-y-2.5">
              <div className="text-xs text-[#8B98A9]">{t.metrics.tradingDays}</div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span className="text-base font-bold text-[#F8FAFC]">
                  {account.tradingDaysCount}
                </span>
                <span className="text-xs text-[#8B98A9]">
                  / {account.minTradingDays} min
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#1E2633] overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (account.tradingDaysCount / Math.max(1, account.minTradingDays)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Performance Analytics & Consistency Score Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] px-4 py-3.5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn' ? 'উইন রেট ও মোট ট্রেড' : 'Win Rate & Executed Trades'}
              </div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span className="text-base font-bold text-[#F8FAFC]">{winRatePct}%</span>
                <span className="text-xs text-[#8B98A9]">
                  {displayedTrades.length} {lang === 'bn' ? 'ট্রেড' : 'trades'}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] px-4 py-3.5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn' ? 'প্রফিট ফ্যাক্টর' : 'Profit Factor'}
              </div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span className="text-base font-bold text-emerald-400">
                  {profitFactorLabel}
                </span>
                <span className="text-xs text-[#8B98A9]">
                  {netRealizedProfit >= 0 ? '+' : ''}
                  {formatUsd(netRealizedProfit)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] px-4 py-3.5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn' ? 'গড় লাভ / গড় ক্ষতি' : 'Avg Win / Avg Loss'}
              </div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span className="text-base font-bold text-emerald-400">
                  +{formatUsd(avgWinUsd)}
                </span>
                <span className="text-xs text-rose-400">-{formatUsd(avgLossUsd)}</span>
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] px-4 py-3.5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn' ? 'কনসিসটেন্সি স্কোর' : 'Best Day Consistency'}
              </div>
              <div className="flex items-baseline justify-between font-mono-tabular">
                <span
                  className={`text-base font-bold ${
                    consistencyOk ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {bestDaySharePct}%
                </span>
                <span className="text-xs text-[#8B98A9]">
                  {consistencyOk
                    ? lang === 'bn'
                      ? '<= ৪০% রুল নিরাপদ'
                      : '<= 40% Rule Pass'
                    : lang === 'bn'
                      ? 'উচ্চ কেন্দ্রীকরণ'
                      : 'Concentrated'}
                </span>
              </div>
            </div>
          </div>

          {/* Equity Curve & Simulator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  {t.chartTitle}
                </h2>
                <div className="flex items-center gap-4 text-[11px] font-mono-tabular text-[#8B98A9]">
                  {targetDollar !== null && (
                    <span>Target: {formatUsd(account.initialBalance + targetDollar)}</span>
                  )}
                  <span>Floor: {formatUsd(maxDrawdownFloor)}</span>
                </div>
              </div>

              <div className="w-full overflow-hidden">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-56"
                  role="img"
                  aria-label={t.chartTitle}
                >
                  {targetDollar !== null && (
                    <line
                      x1={padX}
                      x2={svgW - padX}
                      y1={toY(account.initialBalance + targetDollar)}
                      y2={toY(account.initialBalance + targetDollar)}
                      stroke="#10B981"
                      strokeOpacity="0.45"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  )}
                  <line
                    x1={padX}
                    x2={svgW - padX}
                    y1={toY(account.initialBalance)}
                    y2={toY(account.initialBalance)}
                    stroke="#64748B"
                    strokeOpacity="0.4"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <line
                    x1={padX}
                    x2={svgW - padX}
                    y1={toY(maxDrawdownFloor)}
                    y2={toY(maxDrawdownFloor)}
                    stroke="#F43F5E"
                    strokeOpacity="0.45"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  {chartPoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#34D399"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={polylinePoints}
                    />
                  )}
                  {chartPoints.map((val, idx) => {
                    const x =
                      chartPoints.length === 1
                        ? svgW / 2
                        : padX + (idx / (chartPoints.length - 1)) * (svgW - padX * 2);
                    const y = toY(val);
                    return (
                      <circle
                        key={`${idx}-${val}`}
                        cx={x}
                        cy={y}
                        r={idx === chartPoints.length - 1 ? 4.5 : 3}
                        fill={idx === chartPoints.length - 1 ? '#34D399' : '#0D1117'}
                        stroke="#34D399"
                        strokeWidth="2"
                      />
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  {t.simulatorTitle}
                </h2>
                <span className="text-[11px] font-mono-tabular text-emerald-400">
                  {account.status === 'Breached'
                    ? 'LOCKED'
                    : lang === 'bn'
                      ? 'অটো-গার্ড চালু'
                      : 'Auto-Guard ON'}
                </span>
              </div>

              {/* Hard Auto-Stop Rule Summary */}
              <div className="rounded-lg border border-[#1E2633] bg-[#090C10] px-3 py-2.5 space-y-1 text-[11px]">
                <div className="flex justify-between text-[#8B98A9]">
                  <span>{lang === 'bn' ? 'অটো-ক্লোজ ফ্লোর (Stop-Out)' : 'Auto-Close Stop-Out Floor'}</span>
                  <span className="font-mono-tabular font-semibold text-rose-400">
                    {formatUsd(limits.effectiveHardStopFloor)}
                  </span>
                </div>
                <div className="flex justify-between text-[#8B98A9]">
                  <span>{lang === 'bn' ? 'সর্বোচ্চ লট লিমিট' : 'Max Allowed Lot Cap'}</span>
                  <span className="font-mono-tabular text-[#CBD5E1]">
                    {limits.maxAllowedLots.toFixed(2)} Lots · {limits.drawdownType}
                  </span>
                </div>
              </div>

              {openPosition ? (
                <div className="rounded-lg border border-emerald-500/40 bg-[#090C10] p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#F8FAFC]">
                      {openPosition.symbol} · {openPosition.side} ({openPosition.lots.toFixed(2)} Lots)
                    </span>
                    <span
                      className={`font-mono-tabular font-bold ${
                        openPosition.floatingPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {openPosition.floatingPnl >= 0 ? '+' : ''}
                      {formatUsd(openPosition.floatingPnl)}
                    </span>
                  </div>

                  <div className="flex justify-between text-[11px] font-mono-tabular text-[#8B98A9]">
                    <span>Entry: {openPosition.entryPrice}</span>
                    <span>Live: {openPosition.currentPrice}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => applyMarketMove(0.015)}
                      className="py-1.5 px-2.5 rounded bg-[#141B24] hover:bg-[#1E2633] border border-[#2B3748] text-emerald-400 text-[11px] font-medium cursor-pointer"
                    >
                      +1.5% Move
                    </button>
                    <button
                      type="button"
                      onClick={() => applyMarketMove(-0.025)}
                      className="py-1.5 px-2.5 rounded bg-[#141B24] hover:bg-[#1E2633] border border-[#2B3748] text-rose-400 text-[11px] font-medium cursor-pointer"
                    >
                      -2.5% Adverse
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAutoFeed((prev) => !prev)}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        autoFeed
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-[#11161D] border-[#1E2633] text-[#CBD5E1]'
                      }`}
                    >
                      {autoFeed ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{autoFeed ? 'Stop Tick' : 'Auto Tick'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyTrade}
                      onClick={() => void handleCloseLivePosition()}
                      className="py-2 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'bn' ? 'ট্রেড ক্লোজ করুন' : 'Close Trade'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="block text-xs text-[#8B98A9]">{t.symbol}</label>
                    <select
                      value={symbol}
                      disabled={account.status === 'Breached'}
                      onChange={(e) =>
                        setSymbol(e.target.value as SimulatedTrade['symbol'])
                      }
                      className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                    >
                      {SYMBOLS.map((sym) => (
                        <option key={sym} value={sym}>
                          {sym}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-xs text-[#8B98A9]">{t.side}</label>
                      <div className="grid grid-cols-2 gap-1 p-1 bg-[#090C10] border border-[#1E2633] rounded-lg">
                        {(['Buy', 'Sell'] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={account.status === 'Breached'}
                            onClick={() => setSide(s)}
                            className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              side === s
                                ? 'bg-[#1E2633] text-[#F8FAFC]'
                                : 'text-[#8B98A9]'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs text-[#8B98A9]">{t.lots}</label>
                      <select
                        value={lots}
                        disabled={account.status === 'Breached'}
                        onChange={(e) => setLots(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                      >
                        {[0.25, 0.5, 1.0, 1.5, 2.0, 5.0, 10.0].map((l) => (
                          <option key={l} value={l}>
                            {l.toFixed(2)} Lots
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={account.status === 'Breached' || depositBlocked || busyTrade}
                    onClick={handleOpenLivePosition}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#1E2633] hover:bg-[#283344] disabled:opacity-40 text-[#F8FAFC] border border-emerald-500/40 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {lang === 'bn'
                      ? 'লাইভ পজিশন খুলুন (অটো-রুল গার্ডসহ)'
                      : 'Open Live Trade (Auto-Rule Guarded)'}
                  </button>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={account.status === 'Breached' || depositBlocked || busyTrade}
                      onClick={() => void handleSimulateTrade(true)}
                      className="py-2 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-[#062419] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>{t.winBtn}</span>
                    </button>

                    <button
                      type="button"
                      disabled={account.status === 'Breached' || depositBlocked || busyTrade}
                      onClick={() => void handleSimulateTrade(false)}
                      className="py-2 px-3 rounded-lg bg-[#1A222D] hover:bg-[#232D3B] disabled:opacity-40 text-rose-300 border border-[#2B3748] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>{t.lossBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Risk & Lot-Size Position Calculator */}
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1E2633]">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  {lang === 'bn'
                    ? 'রিস্ক ও পজিশন সাইজ ক্যালকুলেটর (লট সাইজ)'
                    : 'Risk & Position Lot-Size Calculator'}
                </h2>
              </div>
              <span className="text-xs text-[#8B98A9] font-mono-tabular">
                Balance: {formatUsd(account.balance)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-4 items-center">
              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">
                  {lang === 'bn' ? 'ট্রেড প্রতি রিস্ক (%)' : 'Risk Per Trade (%)'}
                </label>
                <select
                  value={riskPct}
                  onChange={(e) => setRiskPct(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                >
                  {[0.25, 0.5, 1.0, 1.5, 2.0].map((r) => (
                    <option key={r} value={r}>
                      {r}%
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">
                  {lang === 'bn' ? 'স্টপ লস (Pips)' : 'Stop Loss (Pips)'}
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={stopLossPips}
                  onChange={(e) => setStopLossPips(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>

              <div>
                <div className="text-xs text-[#8B98A9]">
                  {lang === 'bn' ? 'সর্বোচ্চ রিস্ক পরিমাণ' : 'Max Dollar Risk'}
                </div>
                <div className="text-lg font-bold font-mono-tabular text-amber-400 mt-0.5">
                  {formatUsd(riskAmountUsd)}
                </div>
              </div>

              <div>
                <div className="text-xs text-[#8B98A9]">
                  {lang === 'bn' ? 'সাজেস্টেড লট সাইজ' : 'Recommended Lot Size'}
                </div>
                <div className="text-lg font-bold font-mono-tabular text-emerald-400 mt-0.5">
                  {recommendedLots.toFixed(2)} Lots
                </div>
              </div>
            </div>
          </div>

          {/* AK AI Supervisor — Autonomous 24/7 Rules & Risk Desk */}
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1E2633]">
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-emerald-400" />
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    {lang === 'bn'
                      ? 'AK AI সুপারভাইজার — ২৪/৭ স্বয়ংক্রিয় রুলস ডেস্ক'
                      : 'AK AI Supervisor — 24/7 Autonomous Rules Desk'}
                  </h2>
                  <p className="text-[11px] text-[#8B98A9]">
                    {lang === 'bn'
                      ? 'অ্যাডমিন অফলাইনে থাকলেও আপনার লাইভ অ্যাকাউন্ট রুলস, ড্রডাউন ও পেআউট প্রশ্ন তাৎক্ষণিক সমাধান করে।'
                      : 'Instant rule verification, drawdown checks, and 10-day payout guidance even when Admin is offline.'}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono-tabular text-emerald-400">
                {lang === 'bn' ? '২৪/৭ সক্রিয়' : '24/7 Active'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {(lang === 'bn'
                ? [
                    'আমার বর্তমান অ্যাকাউন্টের Stop-Out ফ্লোর ও নিরাপদ লট লিমিট কত?',
                    'পেআউট পেতে কত দিন অপেক্ষা করতে হবে এবং কী শর্ত রয়েছে?',
                    'রুলস ভঙ্গ করলে ট্রেড কি অটোমেটিক ক্লোজ হবে?',
                  ]
                : [
                    'What is my current Stop-Out floor and safe max lot limit?',
                    'When can I withdraw profit under the 10-day payout cycle?',
                    'How does automatic trade closure protect drawdown limits?',
                  ]
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void handleAskAiSupervisor(preset)}
                  className="px-3 py-1.5 rounded-lg border border-[#1E2633] bg-[#090C10] hover:border-emerald-500/40 text-[11px] text-[#CBD5E1] transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskAiSupervisor();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'ট্রেডিং রুলস, লট লিমিট, ফ্রি ট্রায়াল বা পেআউট সম্পর্কে প্রশ্ন লিখুন...'
                    : 'Ask AK AI Supervisor about trading rules, drawdown, or payouts...'
                }
                className="flex-1 px-3.5 py-2.5 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={aiBusy || aiQuestion.trim().length < 2}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-[#062419] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {aiBusy
                    ? lang === 'bn'
                      ? 'বিশ্লেষণ হচ্ছে...'
                      : 'Analyzing...'
                    : lang === 'bn'
                      ? 'জিজ্ঞাসা করুন'
                      : 'Ask Supervisor'}
                </span>
              </button>
            </form>

            {aiError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {aiError}
              </div>
            )}

            {aiReply && (
              <div className="rounded-lg border border-emerald-500/30 bg-[#090C10] p-4 space-y-1.5">
                <div className="text-[11px] font-semibold text-emerald-400">
                  AK AI Supervisor
                </div>
                <p className="text-xs text-[#E2E8F0] leading-relaxed whitespace-pre-line">
                  {aiReply}
                </p>
              </div>
            )}
          </div>

          {/* Trade Ledger & Payout Log */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 rounded-xl border border-[#1E2633] bg-[#11161D] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1E2633]">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  {t.tradeHistory}
                </h2>
              </div>

              {displayedTrades.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#8B98A9]">
                  {t.emptyTrades}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                        <th className="py-2.5 px-4">Ticket</th>
                        <th className="py-2.5 px-4">Symbol</th>
                        <th className="py-2.5 px-4">Side</th>
                        <th className="py-2.5 px-4 text-right">Lots</th>
                        <th className="py-2.5 px-4 text-right">Entry / Exit</th>
                        <th className="py-2.5 px-4 text-right">Net P&L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E2633] text-xs">
                      {displayedTrades.map((tr) => (
                        <tr key={tr.id} className="hover:bg-[#141B24] h-10">
                          <td className="py-2 px-4 font-mono-tabular text-[#8B98A9]">
                            <div>{tr.ticket}</div>
                            {tr.autoClosed && (
                              <div className="text-[10px] text-rose-400">
                                {tr.closeReason || 'Auto-Closed'}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-4 font-medium text-[#F1F5F9]">
                            {tr.symbol}
                          </td>
                          <td
                            className={`py-2 px-4 font-medium ${
                              tr.side === 'Buy' ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {tr.side}
                          </td>
                          <td className="py-2 px-4 text-right font-mono-tabular text-[#CBD5E1]">
                            {tr.lots.toFixed(2)}
                          </td>
                          <td className="py-2 px-4 text-right font-mono-tabular text-[#94A3B8]">
                            {tr.entryPrice} → {tr.exitPrice}
                          </td>
                          <td
                            className={`py-2 px-4 text-right font-mono-tabular font-semibold ${
                              tr.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {tr.pnl >= 0 ? '+' : ''}
                            {formatUsd(tr.pnl)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 rounded-xl border border-[#1E2633] bg-[#11161D] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1E2633]">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  {t.payoutHistory}
                </h2>
              </div>

              {displayedPayouts.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#8B98A9]">
                  {t.emptyPayouts}
                </div>
              ) : (
                <div className="divide-y divide-[#1E2633]">
                  {displayedPayouts.map((pay) => (
                    <div
                      key={pay.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-medium text-[#F1F5F9]">{pay.method}</div>
                        <div className="text-[#8B98A9] font-mono-tabular mt-0.5">
                          {pay.requestedAt} · {pay.reference}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-tabular font-semibold text-emerald-400">
                          ${pay.amount.toLocaleString('en-US')}
                        </div>
                        <div className="text-[11px] text-[#8B98A9]">{pay.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Tab 2: Payments, 10-Day Payouts & Affiliate Program */}
      {portalTab === 'billing' && (
        <div className="space-y-6">
          {/* 4-Tier Partner Affiliate Card */}
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-[#F8FAFC]">
                  {lang === 'bn'
                    ? '৪-স্তরের অ্যাফিলিয়েট ও পার্টনার প্রোগ্রাম (১০% – ২০%)'
                    : '4-Tier Partner Affiliate & Referral Program (10% – 20%)'}
                </h2>
                <p className="text-xs text-[#8B98A9]">
                  {lang === 'bn'
                    ? 'আপনার রেফারেল লিংক শেয়ার করে প্রতিটি চ্যালেঞ্জ অর্ডারে ২০% পর্যন্ত কমিশন আয় করুন।'
                    : 'Share your partner link to earn up to 20% commission across Bronze, Silver, Gold, and Platinum tiers.'}
                </p>
              </div>
              <div className="flex items-center gap-2 bg-[#090C10] border border-[#1E2633] rounded-lg px-3 py-2 shrink-0">
                <span className="text-xs font-mono-tabular text-[#CBD5E1] max-w-[240px] truncate">
                  {affiliateLink}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(affiliateLink);
                    setCopiedRef(true);
                    setTimeout(() => setCopiedRef(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 shrink-0 cursor-pointer"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedRef ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#1E2633]">
              {AFFILIATE_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className="rounded-lg border border-[#1E2633] bg-[#090C10] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#F1F5F9]">
                      {lang === 'bn' ? tier.nameBn : tier.name}
                    </div>
                    <div className="text-[11px] text-[#8B98A9]">{tier.range} refs</div>
                  </div>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    {tier.ratePct}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1E2633] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                {t.ordersHistory}
              </h2>
              <button
                type="button"
                onClick={onNewChallenge}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                {t.newChallengeBtn}
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8B98A9]">
                {t.emptyOrders}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Program</th>
                      <th className="py-3 px-4">Gateway</th>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2633] text-xs">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#141B24] h-11">
                        <td className="py-2 px-4 font-mono-tabular text-[#8B98A9]">
                          {ord.createdAt}
                        </td>
                        <td className="py-2 px-4 text-[#F1F5F9]">
                          ${ord.accountSize.toLocaleString('en-US')} · {ord.program}
                        </td>
                        <td className="py-2 px-4 text-[#CBD5E1]">
                          {ord.paymentMethod}
                        </td>
                        <td className="py-2 px-4 font-mono-tabular text-[#94A3B8]">
                          {ord.gatewayReference}
                        </td>
                        <td className="py-2 px-4 text-emerald-400 font-medium capitalize">
                          {ord.paymentStatus}
                        </td>
                        <td className="py-2 px-4 text-right font-mono-tabular font-semibold text-[#F8FAFC]">
                          ${ord.amountUsd}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1E2633]">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                {t.payoutHistory}
              </h2>
            </div>
            {(user ? payouts : account.payouts).length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8B98A9]">
                {t.emptyPayouts}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Account</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2633] text-xs">
                    {(user ? payouts : account.payouts).map((p) => (
                      <tr key={p.id} className="hover:bg-[#141B24] h-11">
                        <td className="py-2 px-4 font-mono-tabular text-[#8B98A9]">
                          {p.requestedAt}
                        </td>
                        <td className="py-2 px-4 font-mono-tabular text-[#CBD5E1]">
                          {p.accountNumber || account.accountNumber}
                        </td>
                        <td className="py-2 px-4 text-[#CBD5E1]">{p.method}</td>
                        <td className="py-2 px-4 font-mono-tabular text-[#94A3B8]">
                          {p.reference}
                        </td>
                        <td className="py-2 px-4 text-emerald-400 font-medium">
                          {p.status}
                        </td>
                        <td className="py-2 px-4 text-right font-mono-tabular font-semibold text-emerald-400">
                          ${p.amount.toLocaleString('en-US')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: KYC Verification & Support Ticket Desk */}
      {portalTab === 'kyc' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: KYC Verification */}
          <div className="lg:col-span-6 rounded-xl border border-[#1E2633] bg-[#11161D] p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1E2633]">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">
                    {lang === 'bn' ? 'ট্রেডার KYC ও পেআউট ভেরিফিকেশন' : 'Trader KYC & Payout Verification'}
                  </h2>
                  <p className="text-xs text-[#8B98A9]">
                    {lang === 'bn'
                      ? 'প্রথম পেআউটের পূর্বে পরিচয় ও পেমেন্ট মাধ্যম সংরক্ষণ করুন।'
                      : 'Verify identity and default withdrawal destination.'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono-tabular capitalize text-emerald-400">
                {kycStatus}
              </span>
            </div>

            <form onSubmit={(e) => void handleSaveKyc(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Full Legal Name</label>
                  <input
                    type="text"
                    value={kycFullName}
                    onChange={(e) => setKycFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Country</label>
                  <input
                    type="text"
                    value={kycCountry}
                    onChange={(e) => setKycCountry(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Document Type</label>
                  <select
                    value={kycIdType}
                    onChange={(e) => setKycIdType(e.target.value as KycProfile['idType'])}
                    className="w-full px-3 py-2 text-sm bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  >
                    <option value="NID">National ID (NID)</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">Driving License</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Document Number</label>
                  <input
                    type="text"
                    value={kycIdNumber}
                    onChange={(e) => setKycIdNumber(e.target.value)}
                    placeholder="ID / Passport No."
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Default Payout Method</label>
                  <select
                    value={kycPayoutMethod}
                    onChange={(e) => setKycPayoutMethod(e.target.value as PayoutMethod)}
                    className="w-full px-3 py-2 text-sm bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  >
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="USDT (BEP20)">USDT (BEP20)</option>
                    <option value="USDT (TRC20)">USDT (TRC20)</option>
                    <option value="Wise">Wise</option>
                    <option value="Bank Wire">Bank Wire</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Payout Number / Wallet</label>
                  <input
                    type="text"
                    value={kycDestination}
                    onChange={(e) => setKycDestination(e.target.value)}
                    placeholder="018... / BEP20 (0x...)"
                    className="w-full px-3 py-2 text-sm bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9] focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {kycError && <p className="text-xs text-rose-400">{kycError}</p>}
              {kycSavedMsg && <p className="text-xs text-emerald-400">{kycSavedMsg}</p>}

              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#062419] text-xs font-semibold transition-colors cursor-pointer"
              >
                {user
                  ? lang === 'bn'
                    ? 'KYC তথ্য সংরক্ষণ করুন'
                    : 'Save KYC Profile'
                  : COPY[lang].utilityBar.signIn}
              </button>
            </form>
          </div>

          {/* Right: Live Support Ticket Desk */}
          <div className="lg:col-span-6 rounded-xl border border-[#1E2633] bg-[#11161D] p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-[#1E2633]">
              <LifeBuoy className="w-5 h-5 text-emerald-400" />
              <div>
                <h2 className="text-base font-bold text-[#F8FAFC]">
                  {lang === 'bn' ? '২৪/৭ ট্রেডার সাপোর্ট টিকিট ডেস্ক' : '24/7 Trader Support Ticket Desk'}
                </h2>
                <p className="text-xs text-[#8B98A9]">
                  {lang === 'bn'
                    ? 'পেমেন্ট, পেআউট বা অ্যাকাউন্ট রুলস সংক্রান্ত যেকোনো প্রশ্নে টিকিট জমা দিন।'
                    : 'Submit inquiries about payouts, payment gateway orders, or account rules.'}
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleSubmitTicket(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Category</label>
                  <select
                    value={tktCategory}
                    onChange={(e) =>
                      setTktCategory(e.target.value as SupportTicket['category'])
                    }
                    className="w-full px-3 py-2 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  >
                    <option value="Payout">Payout</option>
                    <option value="Payment Gateway">Payment Gateway</option>
                    <option value="Trading Rules">Trading Rules</option>
                    <option value="Account Reset">Account Reset</option>
                    <option value="KYC">KYC</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#94A3B8]">Subject</label>
                  <input
                    type="text"
                    value={tktSubject}
                    onChange={(e) => setTktSubject(e.target.value)}
                    placeholder={lang === 'bn' ? 'বিষয় লিখুন...' : 'Ticket subject...'}
                    className="w-full px-3 py-2 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">Message</label>
                <textarea
                  rows={3}
                  value={tktMessage}
                  onChange={(e) => setTktMessage(e.target.value)}
                  placeholder={lang === 'bn' ? 'বিস্তারিত লিখুন...' : 'Describe your issue...'}
                  className="w-full px-3 py-2 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>

              {tktError && <p className="text-xs text-rose-400">{tktError}</p>}
              {tktStatusMsg && <p className="text-xs text-emerald-400">{tktStatusMsg}</p>}

              <button
                type="submit"
                disabled={tktBusy}
                className="px-4 py-2 rounded-lg bg-[#1E2633] hover:bg-[#283344] text-[#F8FAFC] text-xs font-semibold cursor-pointer"
              >
                {user
                  ? tktBusy
                    ? 'Sending...'
                    : lang === 'bn'
                      ? 'সাপোর্ট টিকিট পাঠান'
                      : 'Submit Ticket'
                  : COPY[lang].utilityBar.signIn}
              </button>
            </form>

            {/* User Ticket History */}
            {tickets.length > 0 && (
              <div className="pt-4 border-t border-[#1E2633] space-y-2.5">
                <div className="text-xs font-semibold text-[#94A3B8]">
                  Recent Tickets
                </div>
                {tickets.map((tk) => (
                  <div
                    key={tk.id}
                    className="p-3 rounded-lg bg-[#090C10] border border-[#1E2633] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F1F5F9]">
                        {tk.subject}
                      </span>
                      <span
                        className={
                          tk.status === 'Resolved' ? 'text-emerald-400' : 'text-amber-400'
                        }
                      >
                        {tk.status}
                      </span>
                    </div>
                    <p className="text-[#8B98A9]">{tk.message}</p>
                    {tk.aiAutoReply && (
                      <div className="pt-1.5 border-t border-[#1E2633] text-sky-300 whitespace-pre-line">
                        AK AI Supervisor: {tk.aiAutoReply}
                      </div>
                    )}
                    {tk.adminReply && (
                      <div className="pt-1.5 border-t border-[#1E2633] text-emerald-300">
                        Admin Reply: {tk.adminReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Funded Trader Certificate Modal */}
      {showCertificate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl rounded-xl border border-emerald-400/40 bg-[#0D1117] p-8 space-y-6 text-center">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowCertificate(false)}
                className="text-[#8B98A9] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-mono-tabular text-emerald-400 tracking-widest">
                {(siteConfig.brandName || 'AK Faunded Capital').toUpperCase()} · OFFICIAL ALLOCATION CERTIFICATE
              </div>
              <h3 className="text-2xl font-bold text-[#F8FAFC]">
                Funded Proprietary Trader
              </h3>
            </div>

            <div className="py-6 border-y border-[#1E2633] space-y-2">
              <div className="text-xs text-[#8B98A9]">Awarded To</div>
              <div className="text-3xl font-bold text-[#F8FAFC]">
                {account.traderName}
              </div>
              <div className="text-sm font-mono-tabular text-emerald-400 pt-2">
                {formatUsd(account.initialBalance)} Allocation · {account.profitSplitPct}% Profit Split · {account.accountNumber}
              </div>
              <div className="text-xs font-mono-tabular text-[#94A3B8] pt-1">
                Verification ID: CERT-{account.accountNumber}-AK
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#8B98A9]">
              <span>Issued: {account.createdAt}</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const verifyUrl = `${window.location.origin}/?cert=CERT-${account.accountNumber}-AK`;
                    void navigator.clipboard?.writeText(verifyUrl);
                    setCopiedCertLink(true);
                    setTimeout(() => setCopiedCertLink(false), 1500);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2B3748] bg-[#141B24] hover:border-emerald-400/60 text-[#F1F5F9] font-medium cursor-pointer"
                >
                  {copiedCertLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{copiedCertLink ? 'Link Copied' : 'Copy Verify Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 text-[#062419] font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Certificate</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
