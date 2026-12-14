import { useEffect, useState, type FormEvent } from 'react';
import {
  Bot,
  Check,
  Edit3,
  Landmark,
  Layers,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ACCOUNT_SIZES, DEFAULT_SITE_CONFIG } from '../data/propFirmData';
import {
  AiDeskAuditResult,
  runAiAdminDeskAudit,
} from '../lib/aiSupervisorService';
import {
  adminIssueManualPayout,
  adminResetBreachedAccount,
  adminResolveSupportTicket,
  adminUpdateAccount,
  adminUpdateKycStatus,
  adminUpdateOrderStatus,
  adminUpdatePayoutStatus,
  loadAdminSnapshot,
  saveSiteConfig,
} from '../lib/firestoreService';
import {
  AccountSize,
  BookMode,
  FundedAccount,
  KycProfile,
  Language,
  PaidProgramId,
  PaymentOrder,
  PayoutMethod,
  PayoutRecord,
  ProgramRuleConfig,
  SiteConfig,
  SupportTicket,
} from '../types/trading';

interface AdminPanelProps {
  lang: Language;
  siteConfig: SiteConfig;
  onBackToOverview: () => void;
}

type AdminTab = 'orders' | 'payouts' | 'accounts' | 'bbook' | 'kyc' | 'tickets' | 'cms';

const PROGRAM_LABELS: Record<PaidProgramId, string> = {
  'two-step': '2-Step Standard ($20 Special)',
  'one-step': '1-Step Express',
  instant: 'Instant Funding',
};

export function AdminPanel({
  lang,
  siteConfig,
  onBackToOverview,
}: AdminPanelProps) {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [accounts, setAccounts] = useState<FundedAccount[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [kycList, setKycList] = useState<KycProfile[]>([]);

  const [tab, setTab] = useState<AdminTab>('orders');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});
  const [deskNotice, setDeskNotice] = useState('');
  const [deskError, setDeskError] = useState('');

  // Manual Admin Payout form state
  const [manualAccId, setManualAccId] = useState('');
  const [manualAmount, setManualAmount] = useState('100');
  const [manualMethod, setManualMethod] = useState<PayoutMethod>('bKash');
  const [manualDest, setManualDest] = useState('');
  const [manualRef, setManualRef] = useState('');
  const [manualBusy, setManualBusy] = useState(false);

  // Account Editor state
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accDraft, setAccDraft] = useState<{
    stage: FundedAccount['stage'];
    status: FundedAccount['status'];
    bookMode: BookMode;
    balance: number;
    profitSplitPct: number;
    payoutCadenceDays: number;
    dailyLossLimitPct: number;
    maxDrawdownPct: number;
    breachReason: string;
  } | null>(null);
  const [accSaving, setAccSaving] = useState(false);

  // A-to-Z Site & Rules CMS state
  const [cmsDraft, setCmsDraft] = useState<SiteConfig>(siteConfig);
  const [cmsDirty, setCmsDirty] = useState(false);
  const [cmsSaving, setCmsSaving] = useState(false);
  const [cmsMsg, setCmsMsg] = useState('');

  // AI Auto-Pilot state (orders + tickets + alerts only; never payouts)
  const [autoPilotOn, setAutoPilotOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ak_ai_autopilot_on') === 'true';
    } catch {
      return false;
    }
  });
  const [aiBusy, setAiBusy] = useState(false);
  const [aiAudit, setAiAudit] = useState<AiDeskAuditResult | null>(null);
  const [aiActionLogs, setAiActionLogs] = useState<string[]>([]);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    if (!cmsDirty) {
      setCmsDraft(siteConfig);
    }
  }, [siteConfig, cmsDirty]);

  const refresh = async () => {
    setLoading(true);
    setDeskError('');
    try {
      const snap = await loadAdminSnapshot();
      setOrders(snap.orders);
      setPayouts(snap.payouts);
      setAccounts(snap.accounts);
      setTickets(snap.tickets);
      setKycList(snap.kycList);
      const firstFunded = snap.accounts.find(
        (a) => a.stage === 'Funded' && a.status !== 'Breached'
      );
      if (firstFunded && !manualAccId) {
        setManualAccId(firstFunded.id);
      }
    } catch (err) {
      setDeskError(
        err instanceof Error ? err.message : 'Failed to load admin snapshot.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('ak_ai_autopilot_on', autoPilotOn ? 'true' : 'false');
    } catch {
      // ignore storage error
    }
  }, [autoPilotOn]);

  useEffect(() => {
    if (loading || !autoPilotOn || aiBusy || aiAudit !== null) return;
    const hasPendingOrders = orders.some((o) => o.paymentStatus === 'pending');
    const hasOpenTickets = tickets.some((tk) => tk.status === 'Open');
    if (hasPendingOrders || hasOpenTickets) {
      void handleRunAiDeskAudit(true);
    }
  }, [loading, autoPilotOn, orders, tickets, aiBusy, aiAudit]);

  const totalRevenue = orders
    .filter((o) => o.paymentStatus === 'verified')
    .reduce((sum, o) => sum + o.amountUsd, 0);

  const pendingPayoutsCount = payouts.filter((p) => p.status === 'Processing').length;
  const pendingKycCount = kycList.filter((k) => k.kycStatus === 'pending').length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;

  const fundedAccounts = accounts.filter(
    (a) => a.stage === 'Funded' && a.status !== 'Breached'
  );

  // Live B-Book Pool & Real Risk Exposure Metrics
  const reservePct = siteConfig.payoutReservePct ?? 40;
  const settledPayoutsTotal = payouts
    .filter((p) => p.status === 'Settled')
    .reduce((sum, p) => sum + p.amount, 0);
  const pendingPayoutsTotal = payouts
    .filter((p) => p.status === 'Processing')
    .reduce((sum, p) => sum + p.amount, 0);
  const netBBookCashPool = totalRevenue - settledPayoutsTotal;
  const recommendedReserveUsd = Math.round((totalRevenue * reservePct) / 100);
  const bBookCount = accounts.filter((a) => (a.bookMode ?? 'B-Book') === 'B-Book').length;
  const aBookCount = accounts.filter((a) => a.bookMode === 'A-Book').length;
  const totalFundedAllocated = fundedAccounts.reduce((sum, a) => sum + a.initialBalance, 0);
  const realDrawdownExposure = fundedAccounts.reduce(
    (sum, a) => sum + Math.round((a.initialBalance * a.maxDrawdownPct) / 100),
    0
  );
  const withdrawableLiability = fundedAccounts
    .filter((a) => a.balance > a.initialBalance)
    .reduce(
      (sum, a) =>
        sum + Math.round(((a.balance - a.initialBalance) * a.profitSplitPct) / 100),
      0
    );

  const handleSetOrderStatus = async (
    orderId: string,
    status: PaymentOrder['paymentStatus']
  ) => {
    setDeskError('');
    await adminUpdateOrderStatus(orderId, status);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, paymentStatus: status } : o))
    );
  };

  const handleSetPayoutStatus = async (
    payout: PayoutRecord,
    status: PayoutRecord['status']
  ) => {
    setDeskError('');
    setDeskNotice('');
    const customRef = (payoutRefs[payout.id] || '').trim();
    const ref =
      customRef || `AF-TX-${Math.floor(100000 + Math.random() * 899999)}`;
    const matchedAccount = accounts.find((a) => a.id === payout.accountId);

    const res = await adminUpdatePayoutStatus(payout, status, ref, matchedAccount);
    setPayouts((prev) =>
      prev.map((p) =>
        p.id === payout.id ? { ...p, status, reference: ref } : p
      )
    );
    if (res.nextBalance !== undefined && matchedAccount) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === matchedAccount.id
            ? {
                ...a,
                balance: res.nextBalance as number,
                equity: res.nextBalance as number,
                dayStartBalance: res.nextBalance as number,
                equityHistory: [
                  ...a.equityHistory,
                  res.nextBalance as number,
                ].slice(-100),
              }
            : a
        )
      );
    }
    setDeskNotice(
      lang === 'bn'
        ? `পেআউট ${payout.accountNumber || payout.id} → ${status} (${ref}) সেট করা হয়েছে।`
        : `Payout ${payout.accountNumber || payout.id} marked ${status} (${ref}).`
    );
  };

  const handleIssueManualPayout = async (e: FormEvent) => {
    e.preventDefault();
    setDeskError('');
    setDeskNotice('');

    const targetAcc = accounts.find((a) => a.id === manualAccId);
    if (!targetAcc) {
      setDeskError(
        lang === 'bn'
          ? 'প্রথমে একটি সক্রিয় ফান্ডেড অ্যাকাউন্ট নির্বাচন করুন।'
          : 'Please select an active Funded account.'
      );
      return;
    }

    const amount = Number(manualAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      setDeskError(
        lang === 'bn' ? 'সঠিক পেআউট পরিমাণ দিন।' : 'Enter a valid payout USD amount.'
      );
      return;
    }

    if (manualDest.trim().length < 3) {
      setDeskError(
        lang === 'bn'
          ? 'ট্রেডারের নম্বর বা ওয়ালেট ঠিকানা দিন।'
          : 'Enter trader destination number or wallet.'
      );
      return;
    }

    setManualBusy(true);
    try {
      const record = await adminIssueManualPayout({
        account: targetAcc,
        amountUsd: amount,
        method: manualMethod,
        destination: manualDest,
        reference: manualRef,
      });

      const grossEquivalent = Math.round(
        (amount * 100) / Math.max(1, targetAcc.profitSplitPct)
      );
      const nextBalance = Math.max(
        targetAcc.initialBalance,
        targetAcc.balance - grossEquivalent
      );

      setPayouts((prev) => [record, ...prev]);
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === targetAcc.id
            ? {
                ...a,
                balance: nextBalance,
                equity: nextBalance,
                dayStartBalance: nextBalance,
                equityHistory: [...a.equityHistory, nextBalance].slice(-100),
              }
            : a
        )
      );
      setManualDest('');
      setManualRef('');
      setDeskNotice(
        lang === 'bn'
          ? `অ্যাডমিন ম্যানুয়াল পেআউট $${Math.round(amount)} সফলভাবে সেটেল হয়েছে (${record.reference})।`
          : `Admin manual payout of $${Math.round(amount)} settled (${record.reference}).`
      );
    } catch (err) {
      setDeskError(
        err instanceof Error ? err.message : 'Failed to issue manual payout.'
      );
    } finally {
      setManualBusy(false);
    }
  };

  const handleOpenAccountEditor = (acc: FundedAccount) => {
    setEditingAccId(acc.id);
    setAccDraft({
      stage: acc.stage,
      status: acc.status,
      bookMode: acc.bookMode ?? 'B-Book',
      balance: acc.balance,
      profitSplitPct: acc.profitSplitPct,
      payoutCadenceDays: acc.payoutCadenceDays,
      dailyLossLimitPct: acc.dailyLossLimitPct,
      maxDrawdownPct: acc.maxDrawdownPct,
      breachReason: acc.breachReason || '',
    });
  };

  const handleSaveAccountEdit = async (acc: FundedAccount) => {
    if (!accDraft || accSaving) return;
    setAccSaving(true);
    setDeskError('');
    try {
      await adminUpdateAccount({
        accountId: acc.id,
        stage: accDraft.stage,
        status: accDraft.status,
        bookMode: accDraft.bookMode,
        balance: accDraft.balance,
        profitSplitPct: accDraft.profitSplitPct,
        payoutCadenceDays: accDraft.payoutCadenceDays,
        dailyLossLimitPct: accDraft.dailyLossLimitPct,
        maxDrawdownPct: accDraft.maxDrawdownPct,
        equityHistory: acc.equityHistory,
        breachReason: accDraft.breachReason,
      });
      const cleanBal = Math.max(0, Math.round(accDraft.balance));
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === acc.id
            ? {
                ...a,
                stage: accDraft.stage,
                status: accDraft.status,
                bookMode: accDraft.bookMode,
                balance: cleanBal,
                equity: cleanBal,
                dayStartBalance: cleanBal,
                profitSplitPct: accDraft.profitSplitPct,
                payoutCadenceDays: accDraft.payoutCadenceDays,
                dailyLossLimitPct: accDraft.dailyLossLimitPct,
                maxDrawdownPct: accDraft.maxDrawdownPct,
                equityHistory: [...a.equityHistory, cleanBal].slice(-100),
                breachReason:
                  accDraft.status === 'Breached'
                    ? accDraft.breachReason || 'Locked by Admin'
                    : undefined,
              }
            : a
        )
      );
      setEditingAccId(null);
      setAccDraft(null);
      setDeskNotice(
        lang === 'bn'
          ? `অ্যাকাউন্ট ${acc.accountNumber} আপডেট করা হয়েছে।`
          : `Account ${acc.accountNumber} updated.`
      );
    } catch (err) {
      setDeskError(
        err instanceof Error ? err.message : 'Failed to update account.'
      );
    } finally {
      setAccSaving(false);
    }
  };

  const handleToggleAccountBook = async (acc: FundedAccount) => {
    const nextBook: BookMode = (acc.bookMode ?? 'B-Book') === 'B-Book' ? 'A-Book' : 'B-Book';
    setDeskError('');
    setDeskNotice('');
    try {
      await adminUpdateAccount({
        accountId: acc.id,
        stage: acc.stage,
        status: acc.status,
        bookMode: nextBook,
        balance: acc.balance,
        profitSplitPct: acc.profitSplitPct,
        payoutCadenceDays: acc.payoutCadenceDays,
        dailyLossLimitPct: acc.dailyLossLimitPct,
        maxDrawdownPct: acc.maxDrawdownPct,
        equityHistory: acc.equityHistory,
        breachReason: acc.breachReason,
      });
      setAccounts((prev) =>
        prev.map((a) => (a.id === acc.id ? { ...a, bookMode: nextBook } : a))
      );
      setDeskNotice(
        lang === 'bn'
          ? `অ্যাকাউন্ট ${acc.accountNumber} এখন ${nextBook} মোডে রাউট করা হয়েছে।`
          : `Account ${acc.accountNumber} routed to ${nextBook}.`
      );
    } catch (err) {
      setDeskError(err instanceof Error ? err.message : 'Failed to switch book mode.');
    }
  };

  const handleResetBreached = async (acc: FundedAccount) => {
    await adminResetBreachedAccount(acc.id, acc.initialBalance);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === acc.id
          ? {
              ...a,
              status: 'Active',
              balance: acc.initialBalance,
              equity: acc.initialBalance,
              dayStartBalance: acc.initialBalance,
              tradingDaysCount: 0,
              equityHistory: [acc.initialBalance],
              breachReason: undefined,
              lockedAt: undefined,
            }
          : a
      )
    );
  };

  const handleUpdateKyc = async (
    uid: string,
    status: KycProfile['kycStatus']
  ) => {
    setDeskError('');
    await adminUpdateKycStatus(uid, status);
    setKycList((prev) =>
      prev.map((k) => (k.userId === uid ? { ...k, kycStatus: status } : k))
    );
    setDeskNotice(
      lang === 'bn'
        ? `ট্রেডার KYC স্ট্যাটাস → ${status} আপডেট হয়েছে।`
        : `Trader KYC status updated to ${status}.`
    );
  };

  const handleResolveTicket = async (ticketId: string) => {
    const reply = (
      replyDrafts[ticketId] || 'Resolved by AK Faunded Capital Desk.'
    ).trim();
    await adminResolveSupportTicket(ticketId, reply);
    setTickets((prev) =>
      prev.map((tk) =>
        tk.id === ticketId
          ? { ...tk, status: 'Resolved', adminReply: reply }
          : tk
      )
    );
  };

  const handleSaveCms = async (e: FormEvent) => {
    e.preventDefault();
    if (cmsSaving) return;
    setCmsSaving(true);
    setCmsMsg('');
    setDeskError('');
    try {
      await saveSiteConfig(cmsDraft);
      setCmsDirty(false);
      setCmsMsg(
        lang === 'bn'
          ? 'সকল সাইট সেটিংস, পেমেন্ট নম্বর ও রুলস লাইভ ডাটাবেজে সংরক্ষিত ও কার্যকর হয়েছে।'
          : 'All site settings, payment accounts, fees, and rules saved live.'
      );
    } catch (err) {
      setDeskError(
        err instanceof Error ? err.message : 'Failed to save site settings.'
      );
    } finally {
      setCmsSaving(false);
    }
  };

  const updateProgramFee = (
    prog: PaidProgramId,
    sz: AccountSize,
    val: number
  ) => {
    setCmsDirty(true);
    setCmsDraft((prev) => ({
      ...prev,
      programFees: {
        ...prev.programFees,
        [prog]: {
          ...prev.programFees[prog],
          [sz]: Math.max(1, Math.round(val) || 1),
        },
      },
    }));
  };

  const updateProgramRule = (
    prog: PaidProgramId,
    field: keyof ProgramRuleConfig,
    val: number | null
  ) => {
    setCmsDirty(true);
    setCmsDraft((prev) => ({
      ...prev,
      programRules: {
        ...prev.programRules,
        [prog]: {
          ...prev.programRules[prog],
          [field]: val,
        },
      },
    }));
  };

  // AI Auto-Pilot executes ONLY order verification & rule-based ticket resolution.
  // Payout settlement & rejection stay strictly Admin-only.
  const applyAuditDecisions = async (audit: AiDeskAuditResult) => {
    const logs: string[] = [];

    for (const act of audit.orderActions) {
      const targetOrder = orders.find((o) => o.id === act.orderId);
      if (
        targetOrder &&
        targetOrder.paymentStatus === 'pending' &&
        act.decision === 'verify'
      ) {
        await handleSetOrderStatus(targetOrder.id, 'verified');
        logs.push(
          `Order ${targetOrder.gatewayReference} → Verified (${act.reason})`
        );
      }
    }

    for (const act of audit.payoutActions) {
      const targetPayout = payouts.find((p) => p.id === act.payoutId);
      if (targetPayout && targetPayout.status === 'Processing') {
        logs.push(
          `Payout ${targetPayout.accountNumber || targetPayout.id}: AI Review Only (${act.reason}) — Admin approval required`
        );
      }
    }

    for (const act of audit.ticketActions) {
      const targetTicket = tickets.find((tk) => tk.id === act.ticketId);
      if (
        targetTicket &&
        targetTicket.status === 'Open' &&
        act.decision === 'resolve' &&
        act.reply
      ) {
        await adminResolveSupportTicket(targetTicket.id, act.reply);
        setTickets((prev) =>
          prev.map((tk) =>
            tk.id === targetTicket.id
              ? { ...tk, status: 'Resolved', adminReply: act.reply }
              : tk
          )
        );
        logs.push(
          `Ticket "${targetTicket.subject}" → Auto-Resolved by AK AI Supervisor`
        );
      }
    }

    if (logs.length === 0) {
      logs.push(
        lang === 'bn'
          ? 'সব রেকর্ড রুলস অনুযায়ী যাচাই করা হয়েছে — কোনো পেন্ডিং স্বয়ংক্রিয় পরিবর্তন প্রয়োজন হয়নি।'
          : 'All items audited against firm rules — no pending automatic changes required.'
      );
    }
    setAiActionLogs(logs);
  };

  const handleRunAiDeskAudit = async (executeImmediately: boolean) => {
    if (aiBusy) return;
    setAiError('');
    setAiBusy(true);
    try {
      const result = await runAiAdminDeskAudit({
        lang,
        orders,
        payouts,
        accounts,
        tickets,
      });
      setAiAudit(result);
      if (executeImmediately) {
        await applyAuditDecisions(result);
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'AI সুপারভাইজার অডিট চালানো যায়নি।'
            : 'Failed to run AI Desk Audit.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#1E2633]">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">
            {lang === 'bn'
              ? `${siteConfig.brandName} — এ-টু-জেড অ্যাডমিন কন্ট্রোল সেন্টার`
              : `${siteConfig.brandName} — A-to-Z Admin Control Center`}
          </h1>
          <p className="text-xs text-[#8B98A9] mt-1">
            {lang === 'bn'
              ? 'সাইটের নাম, পেমেন্ট গেটওয়ে, ফি, ট্রেডিং রুলস, KYC, অ্যাকাউন্ট ও ম্যানুয়াল পেআউট সম্পূর্ণ অ্যাডমিনের নিয়ন্ত্রণে পরিচালনা করুন।'
              : 'Full Admin control over branding, payment gateways, challenge fees, rules, KYC, accounts, and Admin-only payout settlements.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#CBD5E1] bg-[#11161D] border border-[#1E2633] rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onBackToOverview}
            className="px-4 py-2 text-xs font-medium text-[#CBD5E1] border border-[#1E2633] rounded-lg cursor-pointer"
          >
            Overview
          </button>
        </div>
      </div>

      {deskError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {deskError}
        </div>
      )}
      {deskNotice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          {deskNotice}
        </div>
      )}

      {/* 4 Admin KPI Cells */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5">
          <div className="text-xs text-[#8B98A9]">Verified Gateway Revenue</div>
          <div className="text-2xl font-bold font-mono-tabular text-emerald-400 mt-1">
            ${totalRevenue.toLocaleString('en-US')}
          </div>
        </div>
        <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5">
          <div className="text-xs text-[#8B98A9]">Active / Trial Accounts</div>
          <div className="text-2xl font-bold font-mono-tabular text-[#F8FAFC] mt-1">
            {accounts.length}
          </div>
        </div>
        <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5">
          <div className="text-xs text-[#8B98A9]">Pending Payouts (Admin-Only)</div>
          <div className="text-2xl font-bold font-mono-tabular text-amber-400 mt-1">
            {pendingPayoutsCount}
          </div>
        </div>
        <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5">
          <div className="text-xs text-[#8B98A9]">Pending KYC · Open Tickets</div>
          <div className="text-2xl font-bold font-mono-tabular text-[#F8FAFC] mt-1">
            {pendingKycCount} · {openTicketsCount}
          </div>
        </div>
      </div>

      {/* Autonomous AK AI Desk Supervisor Card */}
      <div className="rounded-xl border border-emerald-500/30 bg-[#11161D] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Bot className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#F8FAFC]">
                {lang === 'bn'
                  ? 'AK AI অটো-পাইলট সুপারভাইজার (অর্ডার, রিস্ক ও টিকিট তদারকি)'
                  : 'AK AI Auto-Pilot Supervisor (Orders, Risk & Tickets)'}
              </div>
              <p className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'AI পেন্ডিং অর্ডার, রিস্ক অ্যালার্ট ও সাপোর্ট টিকিট তদারকি করে। তবে পেআউট অনুমোদন ও পেমেন্ট শুধুমাত্র আপনার (Admin) হাতেই সংরক্ষিত।'
                  : 'Audits pending orders, flags drawdown risks, and resolves rule-based tickets. Payout approvals & settlements remain strictly Admin-only.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !autoPilotOn;
                setAutoPilotOn(next);
                if (next) {
                  void handleRunAiDeskAudit(true);
                }
              }}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                autoPilotOn
                  ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                  : 'bg-[#090C10] border-[#1E2633] text-[#CBD5E1]'
              }`}
            >
              {autoPilotOn
                ? lang === 'bn'
                  ? 'অটো-পাইলট: চালু'
                  : 'Auto-Pilot: ON'
                : lang === 'bn'
                  ? 'অটো-পাইলট: বন্ধ'
                  : 'Auto-Pilot: OFF'}
            </button>

            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void handleRunAiDeskAudit(autoPilotOn)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-[#062419] text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {aiBusy
                  ? lang === 'bn'
                    ? 'AI অডিট চলছে...'
                    : 'Running Audit...'
                  : lang === 'bn'
                    ? 'AI রুলস অডিট চালান'
                    : 'Run AI Rules Audit'}
              </span>
            </button>
          </div>
        </div>

        {aiError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            {aiError}
          </div>
        )}

        {aiAudit && (
          <div className="rounded-lg border border-[#1E2633] bg-[#090C10] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-emerald-400">
                {lang === 'bn'
                  ? 'AI সুপারভাইজার রিপোর্ট'
                  : 'AI Supervisor Audit Summary'}
              </span>
              {!autoPilotOn && (
                <button
                  type="button"
                  onClick={() => void applyAuditDecisions(aiAudit)}
                  className="px-3 py-1.5 rounded-md bg-[#1E2633] hover:bg-[#283344] text-emerald-300 text-[11px] font-semibold cursor-pointer"
                >
                  {lang === 'bn'
                    ? 'অর্ডার ও টিকিট অ্যাকশন কার্যকর করুন (পেআউট ছাড়া)'
                    : 'Apply Order & Ticket Actions (Excludes Payouts)'}
                </button>
              )}
            </div>

            <p className="text-[#E2E8F0] leading-relaxed">{aiAudit.summary}</p>

            {aiAudit.payoutActions.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-[#1E2633]">
                <div className="text-[11px] font-semibold text-amber-300">
                  {lang === 'bn'
                    ? 'পেআউট অ্যাডভাইজরি (সিদ্ধান্ত শুধুমাত্র অ্যাডমিনের)'
                    : 'Payout Advisory Notes (Admin Approval Required)'}
                </div>
                {aiAudit.payoutActions.map((pa, idx) => (
                  <div
                    key={`${pa.payoutId}-${idx}`}
                    className="text-[11px] font-mono-tabular text-[#CBD5E1]"
                  >
                    • {pa.payoutId}: {pa.reason}
                  </div>
                ))}
              </div>
            )}

            {aiAudit.riskAlerts.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#1E2633]">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'রিস্ক অ্যালার্ট' : 'Risk Alerts'}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {aiAudit.riskAlerts.map((alert, idx) => (
                    <div
                      key={`${alert.accountNumber}-${idx}`}
                      className="rounded border border-[#1E2633] bg-[#11161D] px-3 py-2 text-[11px]"
                    >
                      <span className="font-mono-tabular font-semibold text-[#F8FAFC]">
                        {alert.accountNumber}
                      </span>{' '}
                      <span className="text-amber-300">({alert.riskLevel})</span>
                      <div className="text-[#94A3B8] mt-0.5">{alert.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {aiActionLogs.length > 0 && (
              <div className="pt-2 border-t border-[#1E2633] space-y-1">
                <div className="text-[11px] font-semibold text-emerald-400">
                  {lang === 'bn' ? 'স্বয়ংক্রিয় অ্যাকশন লগ' : 'Autonomous Action Log'}
                </div>
                {aiActionLogs.map((entry, idx) => (
                  <div
                    key={idx}
                    className="text-[11px] font-mono-tabular text-[#CBD5E1]"
                  >
                    • {entry}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6 Admin Control Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#11161D] border border-[#1E2633] rounded-lg w-fit">
        {(
          [
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'payouts', label: `Payouts · Admin Only (${payouts.length})` },
            { id: 'accounts', label: `Accounts (${accounts.length})` },
            {
              id: 'bbook',
              label:
                lang === 'bn'
                  ? `B-Book ও রিস্ক রিজার্ভ (${bBookCount}B/${aBookCount}A)`
                  : `B-Book Risk Desk (${bBookCount}B/${aBookCount}A)`,
            },
            { id: 'kyc', label: `KYC Review (${kycList.length})` },
            { id: 'tickets', label: `Tickets (${tickets.length})` },
            {
              id: 'cms',
              label:
                lang === 'bn' ? 'সাইট ও রুলস কন্ট্রোল (A–Z)' : 'Site & Rules CMS (A–Z)',
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-[#1E2633] text-[#F8FAFC]'
                : 'text-[#8B98A9] hover:text-[#CBD5E1]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Orders */}
      {tab === 'orders' && (
        <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                <th className="py-3 px-4">Trader</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Gateway</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2633] text-xs">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#8B98A9]">
                    No payment orders recorded yet.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#141B24] h-11">
                    <td className="py-2 px-4 text-[#F1F5F9]">{ord.traderName}</td>
                    <td className="py-2 px-4 font-mono-tabular text-[#CBD5E1]">
                      ${ord.accountSize.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-4 text-[#CBD5E1]">{ord.paymentMethod}</td>
                    <td className="py-2 px-4 font-mono-tabular text-[#8B98A9]">
                      {ord.gatewayReference}
                    </td>
                    <td className="py-2 px-4 capitalize text-emerald-400">
                      {ord.paymentStatus}
                    </td>
                    <td className="py-2 px-4 text-right font-mono-tabular font-semibold text-[#F8FAFC]">
                      ${ord.amountUsd}
                    </td>
                    <td className="py-2 px-4 text-right space-x-2.5">
                      {ord.paymentStatus !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => void handleSetOrderStatus(ord.id, 'verified')}
                          className="text-emerald-400 hover:underline cursor-pointer"
                        >
                          Verify
                        </button>
                      )}
                      {ord.paymentStatus !== 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleSetOrderStatus(ord.id, 'pending')}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Pending
                        </button>
                      )}
                      {ord.paymentStatus !== 'refunded' && (
                        <button
                          type="button"
                          onClick={() => void handleSetOrderStatus(ord.id, 'refunded')}
                          className="text-amber-400 hover:underline cursor-pointer"
                        >
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Admin-Only Payouts */}
      {tab === 'payouts' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-500/30 bg-[#11161D] px-5 py-3.5 flex items-center gap-3 text-xs text-amber-300">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'bn'
                ? 'পেআউট কন্ট্রোল শুধুমাত্র অ্যাডমিনের হাতে — AI বা ট্রেডার কেউই পেআউট নিজে থেকে সেটেল করতে পারবে না। আপনি Approve/Settle করলেই কেবল ফান্ডেড ব্যালেন্স থেকে প্রফিট সমন্বয় হবে।'
                : 'Strict Admin-Only Payout Governance — Neither AI Auto-Pilot nor traders can settle payouts. Account balance deducts only when you click Settle or Issue Manual Payout.'}
            </span>
          </div>

          {/* Manual Admin Payout Issuer */}
          <form
            onSubmit={(e) => void handleIssueManualPayout(e)}
            className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4"
          >
            <div className="text-sm font-bold text-[#F8FAFC]">
              {lang === 'bn'
                ? 'অ্যাডমিন ম্যানুয়াল পেআউট ইস্যু করুন'
                : 'Issue Manual Admin Payout'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">
                  Funded Account
                </label>
                <select
                  value={manualAccId}
                  onChange={(e) => setManualAccId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                >
                  <option value="">-- Select Funded --</option>
                  {fundedAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountNumber} · {acc.traderName} ($
                      {acc.balance.toLocaleString('en-US')})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">
                  Amount (USD)
                </label>
                <input
                  type="number"
                  min={1}
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">Method</label>
                <select
                  value={manualMethod}
                  onChange={(e) => setManualMethod(e.target.value as PayoutMethod)}
                  className="w-full px-3 py-2 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                >
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="USDT (BEP20)">USDT (BEP20)</option>
                  <option value="USDT (TRC20)">USDT (TRC20)</option>
                  <option value="Bank Wire">Bank Wire</option>
                  <option value="Wise">Wise</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">
                  Trader Destination
                </label>
                <input
                  type="text"
                  value={manualDest}
                  onChange={(e) => setManualDest(e.target.value)}
                  placeholder="018... / 0x..."
                  className="w-full px-3 py-2 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-[#94A3B8]">
                  Tx Reference
                </label>
                <input
                  type="text"
                  value={manualRef}
                  onChange={(e) => setManualRef(e.target.value)}
                  placeholder="ADM-TX-..."
                  className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={manualBusy}
              className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-[#062419] text-xs font-semibold cursor-pointer"
            >
              {manualBusy
                ? 'Issuing...'
                : lang === 'bn'
                  ? 'ম্যানুয়াল পেআউট সেটেল করুন'
                  : 'Issue & Settle Payout'}
            </button>
          </form>

          {/* Payout Requests Table */}
          <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                  <th className="py-3 px-4">Trader</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Method & Destination</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2633] text-xs">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#8B98A9]">
                      No payout requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  payouts.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#141B24] h-12">
                      <td className="py-2 px-4 text-[#F1F5F9]">{pay.traderName}</td>
                      <td className="py-2 px-4 font-mono-tabular text-[#CBD5E1]">
                        {pay.accountNumber}
                      </td>
                      <td className="py-2 px-4 text-[#CBD5E1]">
                        {pay.method} · {pay.destination}
                      </td>
                      <td className="py-2 px-4 font-mono-tabular text-[#8B98A9]">
                        {pay.status === 'Processing' ? (
                          <input
                            type="text"
                            value={payoutRefs[pay.id] ?? ''}
                            onChange={(e) =>
                              setPayoutRefs((prev) => ({
                                ...prev,
                                [pay.id]: e.target.value,
                              }))
                            }
                            placeholder="Custom TrxID..."
                            className="w-32 px-2 py-1 text-[11px] font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                          />
                        ) : (
                          pay.reference
                        )}
                      </td>
                      <td
                        className={`py-2 px-4 font-medium ${
                          pay.status === 'Settled'
                            ? 'text-emerald-400'
                            : pay.status === 'Rejected'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                        }`}
                      >
                        {pay.status}
                      </td>
                      <td className="py-2 px-4 text-right font-mono-tabular font-semibold text-emerald-400">
                        ${pay.amount.toLocaleString('en-US')}
                      </td>
                      <td className="py-2 px-4 text-right">
                        {pay.status === 'Processing' && (
                          <div className="inline-flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void handleSetPayoutStatus(pay, 'Settled')}
                              className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Settle</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSetPayoutStatus(pay, 'Rejected')}
                              className="inline-flex items-center gap-1 text-rose-400 hover:underline cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Accounts Management */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                  <th className="py-3 px-4">Account #</th>
                  <th className="py-3 px-4">Trader</th>
                  <th className="py-3 px-4">Book</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Status & Rule Lock</th>
                  <th className="py-3 px-4 text-right">Split / Cycle</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2633] text-xs">
                {accounts.map((acc) => {
                  const isEditing = editingAccId === acc.id && accDraft !== null;
                  const bookVal = acc.bookMode ?? 'B-Book';
                  return (
                    <tr key={acc.id} className="hover:bg-[#141B24]">
                      <td className="py-3 px-4 font-mono-tabular text-[#CBD5E1] align-top">
                        {acc.accountNumber}
                      </td>
                      <td className="py-3 px-4 text-[#F1F5F9] align-top">
                        {acc.traderName}
                      </td>
                      <td className="py-3 px-4 align-top">
                        {isEditing ? (
                          <select
                            value={accDraft.bookMode}
                            onChange={(e) =>
                              setAccDraft({
                                ...accDraft,
                                bookMode: e.target.value as BookMode,
                              })
                            }
                            className="px-2 py-1 text-xs bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                          >
                            <option value="B-Book">B-Book</option>
                            <option value="A-Book">A-Book</option>
                          </select>
                        ) : (
                          <span
                            className={`font-mono-tabular font-semibold ${
                              bookVal === 'A-Book' ? 'text-sky-400' : 'text-emerald-400'
                            }`}
                          >
                            {bookVal}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#CBD5E1] align-top">
                        {isEditing ? (
                          <select
                            value={accDraft.stage}
                            onChange={(e) =>
                              setAccDraft({
                                ...accDraft,
                                stage: e.target.value as FundedAccount['stage'],
                              })
                            }
                            className="px-2 py-1 text-xs bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                          >
                            <option value="Phase 1">Phase 1</option>
                            <option value="Phase 2">Phase 2</option>
                            <option value="Funded">Funded</option>
                            <option value="Free Trial">Free Trial</option>
                          </select>
                        ) : (
                          acc.stage
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <select
                              value={accDraft.status}
                              onChange={(e) =>
                                setAccDraft({
                                  ...accDraft,
                                  status: e.target.value as FundedAccount['status'],
                                })
                              }
                              className="px-2 py-1 text-xs bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                            >
                              <option value="Active">Active</option>
                              <option value="Target Met">Target Met</option>
                              <option value="Breached">Breached</option>
                            </select>
                            <div className="flex gap-1.5">
                              <input
                                type="number"
                                title="Daily Loss %"
                                value={accDraft.dailyLossLimitPct}
                                onChange={(e) =>
                                  setAccDraft({
                                    ...accDraft,
                                    dailyLossLimitPct: Number(e.target.value),
                                  })
                                }
                                className="w-14 px-1.5 py-1 text-[11px] font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                              />
                              <input
                                type="number"
                                title="Max DD %"
                                value={accDraft.maxDrawdownPct}
                                onChange={(e) =>
                                  setAccDraft({
                                    ...accDraft,
                                    maxDrawdownPct: Number(e.target.value),
                                  })
                                }
                                className="w-14 px-1.5 py-1 text-[11px] font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                              />
                            </div>
                          </div>
                        ) : (
                          <>
                            <div
                              className={
                                acc.status === 'Breached'
                                  ? 'text-rose-400 font-medium'
                                  : 'text-emerald-400 font-medium'
                              }
                            >
                              {acc.status}
                            </div>
                            {acc.breachReason && (
                              <div className="text-[11px] text-[#8B98A9] max-w-[240px] truncate">
                                {acc.breachReason}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#94A3B8] align-top">
                        {isEditing ? (
                          <div className="inline-flex gap-1">
                            <input
                              type="number"
                              title="Profit Split %"
                              value={accDraft.profitSplitPct}
                              onChange={(e) =>
                                setAccDraft({
                                  ...accDraft,
                                  profitSplitPct: Number(e.target.value),
                                })
                              }
                              className="w-14 px-1.5 py-1 text-right text-[11px] font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                            />
                            <input
                              type="number"
                              title="Payout Cadence Days"
                              value={accDraft.payoutCadenceDays}
                              onChange={(e) =>
                                setAccDraft({
                                  ...accDraft,
                                  payoutCadenceDays: Number(e.target.value),
                                })
                              }
                              className="w-12 px-1.5 py-1 text-right text-[11px] font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                            />
                          </div>
                        ) : (
                          `${acc.profitSplitPct}% / ${acc.payoutCadenceDays}d`
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#F8FAFC] align-top">
                        {isEditing ? (
                          <input
                            type="number"
                            value={accDraft.balance}
                            onChange={(e) =>
                              setAccDraft({
                                ...accDraft,
                                balance: Number(e.target.value),
                              })
                            }
                            className="w-24 px-2 py-1 text-right text-xs font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded text-[#F1F5F9]"
                          />
                        ) : (
                          `$${acc.balance.toLocaleString('en-US')}`
                        )}
                      </td>
                      <td className="py-3 px-4 text-right align-top space-x-2">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              disabled={accSaving}
                              onClick={() => void handleSaveAccountEdit(acc)}
                              className="text-emerald-400 hover:underline cursor-pointer"
                            >
                              {accSaving ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAccId(null);
                                setAccDraft(null);
                              }}
                              className="text-[#8B98A9] hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenAccountEditor(acc)}
                              className="inline-flex items-center gap-1 text-sky-400 hover:underline cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            {acc.status === 'Breached' && (
                              <button
                                type="button"
                                onClick={() => void handleResetBreached(acc)}
                                className="text-emerald-400 hover:underline cursor-pointer"
                              >
                                Unlock & Reset
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3.5: B-Book Pool & Real Risk Reserve Desk */}
      {tab === 'bbook' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-emerald-500/30 bg-[#11161D] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Landmark className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-[#F8FAFC]">
                  {lang === 'bn'
                    ? 'B-Book লিকুইডিটি পুল ও A-Book হেজিং রাউটিং ডেস্ক'
                    : 'B-Book Cash Reserve Pool & A-Book Hedging Desk'}
                </h2>
                <p className="text-xs text-[#94A3B8] leading-relaxed max-w-3xl">
                  {lang === 'bn'
                    ? `সাইটে সকল নতুন অ্যাকাউন্ট B-Book (ভার্চুয়াল সিমুলেটেড ব্যালেন্স) হিসেবে চালু হয় — ফলে আপনার নিজের পকেট থেকে বিশাল রিয়েল ক্যাপিটাল জমা রাখতে হয় না। চ্যালেঞ্জ ফি রেভিনিউর ${reservePct}% পেআউট রিজার্ভ হিসেবে আলাদা রেখে, ধারাবাহিক লাভজনক ট্রেডারদের এখান থেকেই ১ ক্লিকে A-Book-এ রাউট করতে পারবেন।`
                    : `All accounts default to B-Book simulated liquidity—requiring zero upfront real capital per funded balance. Keep ${reservePct}% of verified challenge revenue in Payout Reserve and route consistently profitable funded traders to A-Book hedging with one click.`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-xs font-mono-tabular">
              <span className="px-3 py-1.5 rounded-lg border border-emerald-500/30 bg-[#090C10] text-emerald-400">
                B-Book: {bBookCount}
              </span>
              <span className="px-3 py-1.5 rounded-lg border border-sky-500/30 bg-[#090C10] text-sky-400">
                A-Book: {aBookCount}
              </span>
            </div>
          </div>

          {/* 4 Live Financial Exposure & Reserve KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn' ? 'নেট B-Book ক্যাশ পুল' : 'Net B-Book Cash Pool'}
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-emerald-400">
                ${netBBookCashPool.toLocaleString('en-US')}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono-tabular">
                ${totalRevenue.toLocaleString('en-US')} Rev − ${settledPayoutsTotal.toLocaleString('en-US')} Paid
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? `প্রস্তাবিত পেআউট রিজার্ভ (${reservePct}%)`
                  : `Recommended Payout Reserve (${reservePct}%)`}
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-[#F8FAFC]">
                ${recommendedReserveUsd.toLocaleString('en-US')}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono-tabular">
                Pending Queue: ${pendingPayoutsTotal.toLocaleString('en-US')}
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'ফান্ডেড অ্যাকাউন্ট রিয়েল ড্রডাউন ঝুঁকি'
                  : 'Funded Max Drawdown Exposure'}
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-amber-400">
                ${realDrawdownExposure.toLocaleString('en-US')}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono-tabular">
                {lang === 'bn' ? 'মোট ফান্ডেড সিমুলেশন' : 'Total Virtual Funded'}: $
                {totalFundedAllocated.toLocaleString('en-US')}
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-1">
              <div className="text-xs text-[#8B98A9]">
                {lang === 'bn'
                  ? 'ট্রেডারদের উইথড্রয়েবল প্রফিট দায়'
                  : 'Accrued Trader Profit Liability'}
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-sky-400">
                ${withdrawableLiability.toLocaleString('en-US')}
              </div>
              <div className="text-[11px] text-[#64748B]">
                {lang === 'bn'
                  ? 'ফান্ডেড অ্যাকাউন্টের বর্তমান প্রফিট শেয়ার'
                  : 'Across active profitable funded accounts'}
              </div>
            </div>
          </div>

          {/* Per-Account B-Book / A-Book Routing Matrix */}
          <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
            <div className="px-5 py-3.5 border-b border-[#1E2633] flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
                <Layers className="w-4 h-4 text-emerald-400" />
                <span>
                  {lang === 'bn'
                    ? 'অ্যাকাউন্ট বুক রাউটিং (B-Book ↔ A-Book সুইচ)'
                    : 'Account Execution Book Routing (B-Book ↔ A-Book)'}
                </span>
              </div>
              <span className="text-[11px] text-[#8B98A9]">
                {lang === 'bn'
                  ? 'শুধুমাত্র অ্যাডমিন রাউটিং পরিবর্তন করতে পারবেন'
                  : 'Admin-only book routing governance'}
              </span>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                  <th className="py-3 px-4">Account #</th>
                  <th className="py-3 px-4">Trader</th>
                  <th className="py-3 px-4">Stage / Status</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4 text-right">10% Max Risk</th>
                  <th className="py-3 px-4">Current Book</th>
                  <th className="py-3 px-4 text-right">Route</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2633] text-xs">
                {accounts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#8B98A9]">
                      No accounts loaded yet.
                    </td>
                  </tr>
                ) : (
                  accounts.map((acc) => {
                    const currentBook = acc.bookMode ?? 'B-Book';
                    const riskUsd = Math.round(
                      (acc.initialBalance * acc.maxDrawdownPct) / 100
                    );
                    return (
                      <tr key={acc.id} className="hover:bg-[#141B24] h-11">
                        <td className="py-2.5 px-4 font-mono-tabular text-[#CBD5E1]">
                          {acc.accountNumber}
                        </td>
                        <td className="py-2.5 px-4 text-[#F1F5F9]">{acc.traderName}</td>
                        <td className="py-2.5 px-4 text-[#94A3B8]">
                          {acc.stage} ·{' '}
                          <span
                            className={
                              acc.status === 'Breached'
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                            }
                          >
                            {acc.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular text-[#F8FAFC]">
                          ${acc.balance.toLocaleString('en-US')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular text-amber-300">
                          ${riskUsd.toLocaleString('en-US')} ({acc.maxDrawdownPct}%)
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular font-semibold">
                          <span
                            className={
                              currentBook === 'A-Book'
                                ? 'text-sky-400'
                                : 'text-emerald-400'
                            }
                          >
                            {currentBook}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void handleToggleAccountBook(acc)}
                            className="px-2.5 py-1 rounded border border-[#1E2633] bg-[#090C10] hover:border-emerald-400/50 text-[#CBD5E1] hover:text-white text-[11px] font-medium cursor-pointer"
                          >
                            {currentBook === 'B-Book'
                              ? 'Switch to A-Book'
                              : 'Switch to B-Book'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: KYC Review */}
      {tab === 'kyc' && (
        <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                <th className="py-3 px-4">Trader Name & Email</th>
                <th className="py-3 px-4">Country</th>
                <th className="py-3 px-4">Document</th>
                <th className="py-3 px-4">Default Payout</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2633] text-xs">
              {kycList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#8B98A9]">
                    No KYC profiles submitted yet.
                  </td>
                </tr>
              ) : (
                kycList.map((k) => (
                  <tr key={k.userId} className="hover:bg-[#141B24] h-11">
                    <td className="py-2.5 px-4">
                      <div className="text-[#F1F5F9] font-medium">
                        {k.fullName || 'Unnamed'}
                      </div>
                      <div className="text-[11px] text-[#8B98A9]">
                        {k.email || k.userId}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-[#CBD5E1]">{k.country}</td>
                    <td className="py-2.5 px-4 font-mono-tabular text-[#CBD5E1]">
                      {k.idType} · {k.idNumber}
                    </td>
                    <td className="py-2.5 px-4 text-[#CBD5E1]">
                      {k.defaultPayoutMethod} · {k.payoutDestination}
                    </td>
                    <td
                      className={`py-2.5 px-4 capitalize font-medium ${
                        k.kycStatus === 'verified'
                          ? 'text-emerald-400'
                          : k.kycStatus === 'pending'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {k.kycStatus}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2.5">
                      {k.kycStatus !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateKyc(k.userId, 'verified')}
                          className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                      )}
                      {k.kycStatus !== 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateKyc(k.userId, 'pending')}
                          className="text-amber-400 hover:underline cursor-pointer"
                        >
                          Pending
                        </button>
                      )}
                      {k.kycStatus !== 'unverified' && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateKyc(k.userId, 'unverified')}
                          className="text-rose-400 hover:underline cursor-pointer"
                        >
                          Unverify
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 5: Support Tickets */}
      {tab === 'tickets' && (
        <div className="space-y-3">
          {tickets.length === 0 ? (
            <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-8 text-center text-xs text-[#8B98A9]">
              No support tickets submitted yet.
            </div>
          ) : (
            tickets.map((tk) => (
              <div
                key={tk.id}
                className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold text-sm text-[#F8FAFC]">
                      {tk.subject}
                    </span>
                    <span className="text-[#8B98A9] ml-2">
                      · {tk.traderName} · {tk.category}
                    </span>
                  </div>
                  <span
                    className={
                      tk.status === 'Resolved' ? 'text-emerald-400' : 'text-amber-400'
                    }
                  >
                    {tk.status}
                  </span>
                </div>

                <p className="text-[#CBD5E1]">{tk.message}</p>

                {tk.aiAutoReply && (
                  <div className="rounded-lg border border-[#1E2633] bg-[#090C10] px-3 py-2 text-sky-300 whitespace-pre-line">
                    AK AI Supervisor: {tk.aiAutoReply}
                  </div>
                )}

                {tk.status === 'Open' ? (
                  <div className="flex gap-2 pt-2">
                    <input
                      type="text"
                      value={replyDrafts[tk.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [tk.id]: e.target.value,
                        }))
                      }
                      placeholder="Write admin resolution reply..."
                      className="flex-1 px-3 py-2 text-xs bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleResolveTicket(tk.id)}
                      className="px-4 py-2 rounded-lg bg-emerald-400 text-[#062419] font-semibold cursor-pointer"
                    >
                      Reply & Resolve
                    </button>
                  </div>
                ) : (
                  <div className="text-emerald-300">Reply: {tk.adminReply}</div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 6: A-to-Z Site & Rules CMS */}
      {tab === 'cms' && (
        <form onSubmit={(e) => void handleSaveCms(e)} className="space-y-6">
          {/* Save Toolbar */}
          <div className="rounded-xl border border-emerald-500/30 bg-[#11161D] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-5 h-5 text-emerald-400" />
              <div>
                <div className="text-sm font-bold text-[#F8FAFC]">
                  {lang === 'bn'
                    ? 'সাইট ব্র্যান্ডিং, গেটওয়ে, ফি ও রুলস এডিটর (A–Z)'
                    : 'Live Site Branding, Gateways, Pricing & Rules Editor (A–Z)'}
                </div>
                <div className="text-xs text-[#8B98A9]">
                  {lang === 'bn'
                    ? 'যেকোনো পরিবর্তন সেভ করার সাথে সাথে পুরো ওয়েবসাইটে লাইভ আপডেট হয়ে যাবে।'
                    : 'Changes saved here update the live storefront, checkout, and trader portal immediately.'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setCmsDraft(DEFAULT_SITE_CONFIG);
                  setCmsDirty(true);
                  setCmsMsg('');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1E2633] text-xs font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="submit"
                disabled={cmsSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-[#062419] text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {cmsSaving
                    ? 'Saving...'
                    : lang === 'bn'
                      ? 'সব সেটিংস লাইভ সেভ করুন'
                      : 'Save All Settings'}
                </span>
              </button>
            </div>
          </div>

          {cmsMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              {cmsMsg}
            </div>
          )}

          {/* Section A: Master Feature Switches */}
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#F8FAFC]">
              {lang === 'bn'
                ? '১. সাইটের মাস্টার কন্ট্রোল সুইচ'
                : '1. Platform Master Controls'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {(
                [
                  {
                    key: 'allowNewOrders',
                    label:
                      lang === 'bn'
                        ? 'নতুন চ্যালেঞ্জ অর্ডার চালু'
                        : 'Allow New Orders',
                  },
                  {
                    key: 'allowFreeTrial',
                    label:
                      lang === 'bn'
                        ? '$10K ফ্রি ডেমো ট্রায়াল চালু'
                        : 'Allow $10K Free Trial',
                  },
                  {
                    key: 'payoutsEnabled',
                    label:
                      lang === 'bn'
                        ? 'ট্রেডার পেআউট রিকোয়েস্ট চালু'
                        : 'Allow Payout Requests',
                  },
                  {
                    key: 'requireKycForPayout',
                    label:
                      lang === 'bn'
                        ? 'পেআউটে ভেরিফাইড KYC বাধ্যতামূলক'
                        : 'Require Verified KYC for Payout',
                  },
                ] as const
              ).map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg border border-[#1E2633] bg-[#090C10] cursor-pointer"
                >
                  <span className="text-[#CBD5E1] font-medium">{toggle.label}</span>
                  <input
                    type="checkbox"
                    checked={cmsDraft[toggle.key]}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft((prev) => ({
                        ...prev,
                        [toggle.key]: e.target.checked,
                      }));
                    }}
                    className="accent-emerald-400 w-4 h-4 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Section B: Brand & Hero Content */}
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-[#F8FAFC]">
              {lang === 'bn'
                ? '২. ব্র্যান্ড নাম, হেডলাইন ও অ্যানাউন্সমেন্ট'
                : '2. Brand Identity, Hero Headline & Announcements'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Brand Name</label>
                <input
                  type="text"
                  value={cmsDraft.brandName}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, brandName: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Footer Copyright</label>
                <input
                  type="text"
                  value={cmsDraft.footerCopyright}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, footerCopyright: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Announcement (বাংলা)</label>
                <input
                  type="text"
                  value={cmsDraft.announcementBn}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, announcementBn: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Announcement (English)</label>
                <input
                  type="text"
                  value={cmsDraft.announcementEn}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, announcementEn: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Hero Headline (বাংলা)</label>
                <input
                  type="text"
                  value={cmsDraft.heroHeadlineBn}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, heroHeadlineBn: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Hero Headline (English)</label>
                <input
                  type="text"
                  value={cmsDraft.heroHeadlineEn}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, heroHeadlineEn: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Hero Subheadline (বাংলা)</label>
                <textarea
                  rows={2}
                  value={cmsDraft.heroSubheadlineBn}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, heroSubheadlineBn: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#94A3B8]">Hero Subheadline (English)</label>
                <textarea
                  rows={2}
                  value={cmsDraft.heroSubheadlineEn}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, heroSubheadlineEn: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-[#090C10] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[#94A3B8]">
                  {lang === 'bn'
                    ? 'অ্যাপ্লিকেশন ডাউনলোড লিংক (APK / Drive / Play Store — ঐচ্ছিক, খালি রাখলে বিল্ট-ইন অ্যাপ ইনস্টল হবে)'
                    : 'Application Download Link (APK / Drive / Play Store URL — optional; defaults to built-in installable app)'}
                </label>
                <input
                  type="url"
                  value={cmsDraft.appDownloadUrl || ''}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, appDownloadUrl: e.target.value });
                  }}
                  placeholder="https://example.com/ak-faunded-capital.apk"
                  className="w-full px-3 py-2 font-mono-tabular bg-[#090C10] border border-[#1E2633] rounded-lg text-emerald-300"
                />
              </div>
            </div>
          </div>

          {/* Section C: Payment Gateways, BDT Rate & Promo */}
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-[#F8FAFC]">
              {lang === 'bn'
                ? '৩. পেমেন্ট গেটওয়ে অ্যাকাউন্ট, BDT রেট ও প্রোমো কোড'
                : '3. Payment Gateway Accounts, BDT Rate & Promo Code'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-lg bg-[#090C10] border border-[#1E2633] space-y-2">
                <label className="flex items-center justify-between font-semibold text-[#F8FAFC]">
                  <span>bKash Personal</span>
                  <input
                    type="checkbox"
                    checked={cmsDraft.bkashEnabled}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({ ...cmsDraft, bkashEnabled: e.target.checked });
                    }}
                    className="accent-emerald-400"
                  />
                </label>
                <input
                  type="text"
                  value={cmsDraft.bkashNumber}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, bkashNumber: e.target.value });
                  }}
                  className="w-full px-3 py-2 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>

              <div className="p-3.5 rounded-lg bg-[#090C10] border border-[#1E2633] space-y-2">
                <label className="flex items-center justify-between font-semibold text-[#F8FAFC]">
                  <span>Nagad Personal</span>
                  <input
                    type="checkbox"
                    checked={cmsDraft.nagadEnabled}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({ ...cmsDraft, nagadEnabled: e.target.checked });
                    }}
                    className="accent-emerald-400"
                  />
                </label>
                <input
                  type="text"
                  value={cmsDraft.nagadNumber}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, nagadNumber: e.target.value });
                  }}
                  className="w-full px-3 py-2 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>

              <div className="p-3.5 rounded-lg bg-[#090C10] border border-[#1E2633] space-y-2">
                <div className="font-semibold text-[#F8FAFC]">
                  BDT Rate, Promo & Reserve %
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="number"
                    title="BDT per 1 USD"
                    value={cmsDraft.bdtRate}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({
                        ...cmsDraft,
                        bdtRate: Number(e.target.value),
                      });
                    }}
                    className="px-2 py-2 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    title="Promo Code"
                    value={cmsDraft.promoCode}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({
                        ...cmsDraft,
                        promoCode: e.target.value.toUpperCase(),
                      });
                    }}
                    className="px-2 py-2 font-mono-tabular uppercase bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  />
                  <input
                    type="number"
                    title="Promo Discount %"
                    value={cmsDraft.promoDiscountPct}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({
                        ...cmsDraft,
                        promoDiscountPct: Number(e.target.value),
                      });
                    }}
                    className="px-2 py-2 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  />
                  <input
                    type="number"
                    min={10}
                    max={90}
                    title="B-Book Payout Reserve %"
                    value={cmsDraft.payoutReservePct ?? 40}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({
                        ...cmsDraft,
                        payoutReservePct: Number(e.target.value),
                      });
                    }}
                    className="px-2 py-2 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-emerald-300"
                  />
                </div>
                <div className="text-[10px] text-[#64748B]">
                  Cols: BDT/$ · Promo · Disc% · B-Book Reserve%
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#090C10] border border-[#1E2633] space-y-2 md:col-span-2 lg:col-span-1">
                <label className="flex items-center justify-between font-semibold text-[#F8FAFC]">
                  <span>Binance USDT Wallet</span>
                  <input
                    type="checkbox"
                    checked={cmsDraft.binanceEnabled}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({ ...cmsDraft, binanceEnabled: e.target.checked });
                    }}
                    className="accent-emerald-400"
                  />
                </label>
                <input
                  type="text"
                  value={cmsDraft.binanceNetwork}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, binanceNetwork: e.target.value });
                  }}
                  placeholder="BNB Smart Chain (BEP20)"
                  className="w-full px-3 py-1.5 bg-[#11161D] border border-[#1E2633] rounded-lg text-[#CBD5E1]"
                />
                <input
                  type="text"
                  value={cmsDraft.binanceAddress}
                  onChange={(e) => {
                    setCmsDirty(true);
                    setCmsDraft({ ...cmsDraft, binanceAddress: e.target.value });
                  }}
                  className="w-full px-3 py-2 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                />
              </div>

              <div className="p-3.5 rounded-lg bg-[#090C10] border border-[#1E2633] space-y-2 md:col-span-2">
                <label className="flex items-center justify-between font-semibold text-[#F8FAFC]">
                  <span>Bank Transfer Account</span>
                  <input
                    type="checkbox"
                    checked={cmsDraft.bankEnabled}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({ ...cmsDraft, bankEnabled: e.target.checked });
                    }}
                    className="accent-emerald-400"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={cmsDraft.bankName}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({ ...cmsDraft, bankName: e.target.value });
                    }}
                    placeholder="Bank Name"
                    className="px-3 py-2 bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    value={cmsDraft.bankAccountName}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({ ...cmsDraft, bankAccountName: e.target.value });
                    }}
                    placeholder="Account Holder"
                    className="px-3 py-2 bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  />
                  <input
                    type="text"
                    value={cmsDraft.bankAccountNumber}
                    onChange={(e) => {
                      setCmsDirty(true);
                      setCmsDraft({
                        ...cmsDraft,
                        bankAccountNumber: e.target.value,
                      });
                    }}
                    placeholder="Account Number"
                    className="px-3 py-2 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded-lg text-[#F1F5F9]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section D: Challenge Fees & Rules per Program */}
          <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5 space-y-5 text-xs">
            <h2 className="text-sm font-bold text-[#F8FAFC]">
              {lang === 'bn'
                ? '৪. চ্যালেঞ্জ প্রোগ্রামের ফি (USD) ও ট্রেডিং রুলস'
                : '4. Challenge Pricing (USD) & Program Risk Rules'}
            </h2>

            {(['two-step', 'one-step', 'instant'] as PaidProgramId[]).map(
              (prog) => {
                const rules = cmsDraft.programRules[prog];
                const fees = cmsDraft.programFees[prog];
                return (
                  <div
                    key={prog}
                    className="rounded-lg border border-[#1E2633] bg-[#090C10] p-4 space-y-4"
                  >
                    <div className="font-semibold text-emerald-400">
                      {PROGRAM_LABELS[prog]}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                      {ACCOUNT_SIZES.map((sz) => (
                        <div key={sz} className="space-y-1">
                          <label className="block text-[11px] text-[#8B98A9]">
                            ${(sz / 1000).toFixed(0)}K Fee ($)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={fees[sz]}
                            onChange={(e) =>
                              updateProgramFee(prog, sz, Number(e.target.value))
                            }
                            className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-2 border-t border-[#1E2633]">
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[#8B98A9]">
                          P1 Target %
                        </label>
                        <input
                          type="number"
                          value={rules.phase1TargetPct ?? ''}
                          placeholder="None"
                          onChange={(e) =>
                            updateProgramRule(
                              prog,
                              'phase1TargetPct',
                              e.target.value === ''
                                ? null
                                : Number(e.target.value)
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[#8B98A9]">
                          P2 Target %
                        </label>
                        <input
                          type="number"
                          value={rules.phase2TargetPct ?? ''}
                          placeholder="None"
                          onChange={(e) =>
                            updateProgramRule(
                              prog,
                              'phase2TargetPct',
                              e.target.value === ''
                                ? null
                                : Number(e.target.value)
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[#8B98A9]">
                          Daily Loss %
                        </label>
                        <input
                          type="number"
                          value={rules.dailyLossPct}
                          onChange={(e) =>
                            updateProgramRule(
                              prog,
                              'dailyLossPct',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[#8B98A9]">
                          Max DD %
                        </label>
                        <input
                          type="number"
                          value={rules.maxDrawdownPct}
                          onChange={(e) =>
                            updateProgramRule(
                              prog,
                              'maxDrawdownPct',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[#8B98A9]">
                          Min Days
                        </label>
                        <input
                          type="number"
                          value={rules.minTradingDays}
                          onChange={(e) =>
                            updateProgramRule(
                              prog,
                              'minTradingDays',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[#8B98A9]">
                          Base Split %
                        </label>
                        <input
                          type="number"
                          value={rules.baseSplitPct}
                          onChange={(e) =>
                            updateProgramRule(
                              prog,
                              'baseSplitPct',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-[#8B98A9]">
                          Payout Days
                        </label>
                        <input
                          type="number"
                          value={rules.payoutCadenceDays}
                          onChange={(e) =>
                            updateProgramRule(
                              prog,
                              'payoutCadenceDays',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono-tabular bg-[#11161D] border border-[#1E2633] rounded text-[#F1F5F9]"
                        />
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </form>
      )}
    </section>
  );
}
