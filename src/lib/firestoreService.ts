import { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CHALLENGE_SPECS, DEFAULT_SITE_CONFIG } from '../data/propFirmData';
import {
  AccountSize,
  BookMode,
  ChallengeProgramId,
  FundedAccount,
  KycProfile,
  PaidProgramId,
  PaymentGatewayMethod,
  PaymentOrder,
  PayoutMethod,
  PayoutRecord,
  ProgramRuleConfig,
  SimulatedTrade,
  SiteConfig,
  SupportTicket,
  TradingPlatform,
} from '../types/trading';
import { db, handleFirestoreError, OperationType } from './firebase';

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString().slice(0, 10);
  }
  if (typeof val === 'string') return val.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

export function subscribeSiteConfig(
  onData: (config: SiteConfig) => void
): () => void {
  const ref = doc(db, 'siteSettings', 'global');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_SITE_CONFIG);
        return;
      }
      const d = snap.data();
      onData({
        brandName:
          typeof d.brandName === 'string' && d.brandName.trim()
            ? d.brandName
            : DEFAULT_SITE_CONFIG.brandName,
        announcementBn:
          typeof d.announcementBn === 'string'
            ? d.announcementBn
            : DEFAULT_SITE_CONFIG.announcementBn,
        announcementEn:
          typeof d.announcementEn === 'string'
            ? d.announcementEn
            : DEFAULT_SITE_CONFIG.announcementEn,
        heroHeadlineBn:
          typeof d.heroHeadlineBn === 'string' && d.heroHeadlineBn.trim()
            ? d.heroHeadlineBn
            : DEFAULT_SITE_CONFIG.heroHeadlineBn,
        heroHeadlineEn:
          typeof d.heroHeadlineEn === 'string' && d.heroHeadlineEn.trim()
            ? d.heroHeadlineEn
            : DEFAULT_SITE_CONFIG.heroHeadlineEn,
        heroSubheadlineBn:
          typeof d.heroSubheadlineBn === 'string'
            ? d.heroSubheadlineBn
            : DEFAULT_SITE_CONFIG.heroSubheadlineBn,
        heroSubheadlineEn:
          typeof d.heroSubheadlineEn === 'string'
            ? d.heroSubheadlineEn
            : DEFAULT_SITE_CONFIG.heroSubheadlineEn,
        footerCopyright:
          typeof d.footerCopyright === 'string'
            ? d.footerCopyright
            : DEFAULT_SITE_CONFIG.footerCopyright,
        allowNewOrders:
          typeof d.allowNewOrders === 'boolean'
            ? d.allowNewOrders
            : DEFAULT_SITE_CONFIG.allowNewOrders,
        allowFreeTrial:
          typeof d.allowFreeTrial === 'boolean'
            ? d.allowFreeTrial
            : DEFAULT_SITE_CONFIG.allowFreeTrial,
        payoutsEnabled:
          typeof d.payoutsEnabled === 'boolean'
            ? d.payoutsEnabled
            : DEFAULT_SITE_CONFIG.payoutsEnabled,
        requireKycForPayout:
          typeof d.requireKycForPayout === 'boolean'
            ? d.requireKycForPayout
            : DEFAULT_SITE_CONFIG.requireKycForPayout,
        bkashEnabled:
          typeof d.bkashEnabled === 'boolean'
            ? d.bkashEnabled
            : DEFAULT_SITE_CONFIG.bkashEnabled,
        bkashNumber:
          typeof d.bkashNumber === 'string'
            ? d.bkashNumber
            : DEFAULT_SITE_CONFIG.bkashNumber,
        nagadEnabled:
          typeof d.nagadEnabled === 'boolean'
            ? d.nagadEnabled
            : DEFAULT_SITE_CONFIG.nagadEnabled,
        nagadNumber:
          typeof d.nagadNumber === 'string'
            ? d.nagadNumber
            : DEFAULT_SITE_CONFIG.nagadNumber,
        binanceEnabled:
          typeof d.binanceEnabled === 'boolean'
            ? d.binanceEnabled
            : DEFAULT_SITE_CONFIG.binanceEnabled,
        binanceAddress:
          typeof d.binanceAddress === 'string'
            ? d.binanceAddress
            : DEFAULT_SITE_CONFIG.binanceAddress,
        binanceNetwork:
          typeof d.binanceNetwork === 'string'
            ? d.binanceNetwork
            : DEFAULT_SITE_CONFIG.binanceNetwork,
        bankEnabled:
          typeof d.bankEnabled === 'boolean'
            ? d.bankEnabled
            : DEFAULT_SITE_CONFIG.bankEnabled,
        bankName:
          typeof d.bankName === 'string'
            ? d.bankName
            : DEFAULT_SITE_CONFIG.bankName,
        bankAccountName:
          typeof d.bankAccountName === 'string'
            ? d.bankAccountName
            : DEFAULT_SITE_CONFIG.bankAccountName,
        bankAccountNumber:
          typeof d.bankAccountNumber === 'string'
            ? d.bankAccountNumber
            : DEFAULT_SITE_CONFIG.bankAccountNumber,
        bdtRate:
          typeof d.bdtRate === 'number' && Number.isFinite(d.bdtRate)
            ? d.bdtRate
            : DEFAULT_SITE_CONFIG.bdtRate,
        promoCode:
          typeof d.promoCode === 'string'
            ? d.promoCode
            : DEFAULT_SITE_CONFIG.promoCode,
        promoDiscountPct:
          typeof d.promoDiscountPct === 'number' &&
          Number.isFinite(d.promoDiscountPct)
            ? d.promoDiscountPct
            : DEFAULT_SITE_CONFIG.promoDiscountPct,
        payoutReservePct:
          typeof d.payoutReservePct === 'number' &&
          Number.isFinite(d.payoutReservePct)
            ? d.payoutReservePct
            : DEFAULT_SITE_CONFIG.payoutReservePct ?? 40,
        appDownloadUrl:
          typeof d.appDownloadUrl === 'string' &&
          (d.appDownloadUrl === '' || /^https?:\/\//i.test(d.appDownloadUrl.trim()))
            ? d.appDownloadUrl.trim().slice(0, 500)
            : '',
        programFees:
          d.programFees && typeof d.programFees === 'object'
            ? {
                'two-step': {
                  ...DEFAULT_SITE_CONFIG.programFees['two-step'],
                  ...(d.programFees['two-step'] || {}),
                },
                'one-step': {
                  ...DEFAULT_SITE_CONFIG.programFees['one-step'],
                  ...(d.programFees['one-step'] || {}),
                },
                instant: {
                  ...DEFAULT_SITE_CONFIG.programFees.instant,
                  ...(d.programFees.instant || {}),
                },
              }
            : DEFAULT_SITE_CONFIG.programFees,
        programRules:
          d.programRules && typeof d.programRules === 'object'
            ? {
                'two-step': {
                  ...DEFAULT_SITE_CONFIG.programRules['two-step'],
                  ...(d.programRules['two-step'] || {}),
                },
                'one-step': {
                  ...DEFAULT_SITE_CONFIG.programRules['one-step'],
                  ...(d.programRules['one-step'] || {}),
                },
                instant: {
                  ...DEFAULT_SITE_CONFIG.programRules.instant,
                  ...(d.programRules.instant || {}),
                },
              }
            : DEFAULT_SITE_CONFIG.programRules,
      });
    },
    () => {
      onData(DEFAULT_SITE_CONFIG);
    }
  );
}

export async function saveSiteConfig(config: SiteConfig): Promise<void> {
  const path = 'siteSettings/global';
  try {
    await setDoc(doc(db, 'siteSettings', 'global'), {
      brandName: config.brandName.trim().slice(0, 80) || DEFAULT_SITE_CONFIG.brandName,
      announcementBn: config.announcementBn.trim().slice(0, 300),
      announcementEn: config.announcementEn.trim().slice(0, 300),
      heroHeadlineBn:
        config.heroHeadlineBn.trim().slice(0, 240) || DEFAULT_SITE_CONFIG.heroHeadlineBn,
      heroHeadlineEn:
        config.heroHeadlineEn.trim().slice(0, 240) || DEFAULT_SITE_CONFIG.heroHeadlineEn,
      heroSubheadlineBn: config.heroSubheadlineBn.trim().slice(0, 600),
      heroSubheadlineEn: config.heroSubheadlineEn.trim().slice(0, 600),
      footerCopyright: config.footerCopyright.trim().slice(0, 160),
      allowNewOrders: Boolean(config.allowNewOrders),
      allowFreeTrial: Boolean(config.allowFreeTrial),
      payoutsEnabled: Boolean(config.payoutsEnabled),
      requireKycForPayout: Boolean(config.requireKycForPayout),
      bkashEnabled: Boolean(config.bkashEnabled),
      bkashNumber: config.bkashNumber.trim().slice(0, 32),
      nagadEnabled: Boolean(config.nagadEnabled),
      nagadNumber: config.nagadNumber.trim().slice(0, 32),
      binanceEnabled: Boolean(config.binanceEnabled),
      binanceAddress: config.binanceAddress.trim().slice(0, 160),
      binanceNetwork: config.binanceNetwork.trim().slice(0, 80),
      bankEnabled: Boolean(config.bankEnabled),
      bankName: config.bankName.trim().slice(0, 120),
      bankAccountName: config.bankAccountName.trim().slice(0, 120),
      bankAccountNumber: config.bankAccountNumber.trim().slice(0, 64),
      bdtRate: Math.min(500, Math.max(50, Number(config.bdtRate) || 120)),
      promoCode: config.promoCode.trim().toUpperCase().slice(0, 32),
      promoDiscountPct: Math.min(80, Math.max(0, Number(config.promoDiscountPct) || 0)),
      payoutReservePct: Math.min(90, Math.max(10, Number(config.payoutReservePct) || 40)),
      appDownloadUrl: (() => {
        const raw = (config.appDownloadUrl || '').trim().slice(0, 500);
        return /^https?:\/\//i.test(raw) ? raw : '';
      })(),
      programFees: config.programFees,
      programRules: config.programRules,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Trader').slice(0, 100);
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkFreeTrialClaimed(uid: string): Promise<boolean> {
  const path = `freeTrialClaims/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'freeTrialClaims', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function claimFreeTrialAccountBatch(params: {
  uid: string;
  traderName: string;
  platform: TradingPlatform;
}): Promise<FundedAccount> {
  const ts = Date.now();
  const accountId = `acc-trial-${ts}`;
  const randNum = Math.floor(10000 + Math.random() * 89999);
  const accountNumber = `AF-TRL-${randNum}`;
  const cleanTrader = params.traderName.trim().slice(0, 120) || 'AK Trial Trader';
  const spec = CHALLENGE_SPECS['free-trial'];

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'freeTrialClaims', params.uid), {
      userId: params.uid,
      accountId,
      claimedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'fundedAccounts', accountId), {
      userId: params.uid,
      accountNumber,
      traderName: cleanTrader,
      program: 'free-trial',
      stage: 'Free Trial',
      status: 'Active',
      bookMode: 'B-Book',
      platform: params.platform,
      initialBalance: 10000,
      balance: 10000,
      equity: 10000,
      dayStartBalance: 10000,
      profitSplitPct: 0,
      payoutCadenceDays: spec.payoutCadenceDays,
      dailyLossLimitPct: spec.dailyLossPct,
      maxDrawdownPct: spec.maxDrawdownPct,
      profitTargetPct: spec.phase1TargetPct,
      minTradingDays: spec.minTradingDays,
      tradingDaysCount: 0,
      equityHistory: [10000],
      orderId: 'FREE_TRIAL',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const today = new Date().toISOString().slice(0, 10);
    return {
      id: accountId,
      userId: params.uid,
      accountNumber,
      traderName: cleanTrader,
      program: 'free-trial',
      stage: 'Free Trial',
      status: 'Active',
      bookMode: 'B-Book',
      platform: params.platform,
      initialBalance: 10000,
      balance: 10000,
      equity: 10000,
      dayStartBalance: 10000,
      profitSplitPct: 0,
      payoutCadenceDays: spec.payoutCadenceDays,
      dailyLossLimitPct: spec.dailyLossPct,
      maxDrawdownPct: spec.maxDrawdownPct,
      profitTargetPct: spec.phase1TargetPct,
      minTradingDays: spec.minTradingDays,
      tradingDaysCount: 0,
      orderId: 'FREE_TRIAL',
      createdAt: today,
      equityHistory: [10000],
      trades: [],
      payouts: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `freeTrialClaims/${params.uid}`);
  }
}

export async function loadUserKyc(uid: string): Promise<KycProfile | null> {
  const path = `users/${uid}/private/kyc`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'kyc'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      userId: String(d.userId || uid),
      email: typeof d.email === 'string' ? d.email : '',
      fullName: String(d.fullName || ''),
      country: String(d.country || 'Bangladesh'),
      idType: (d.idType as KycProfile['idType']) || 'NID',
      idNumber: String(d.idNumber || ''),
      defaultPayoutMethod: (d.defaultPayoutMethod as PayoutMethod) || 'USDT (TRC20)',
      payoutDestination: String(d.payoutDestination || ''),
      kycStatus: (d.kycStatus as KycProfile['kycStatus']) || 'pending',
      updatedAt: formatTimestamp(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserKyc(
  uid: string,
  payload: Omit<KycProfile, 'userId' | 'kycStatus' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/private/kyc`;
  try {
    await setDoc(doc(db, 'users', uid, 'private', 'kyc'), {
      userId: uid,
      email: (payload.email || '').trim().slice(0, 160),
      fullName: payload.fullName.trim().slice(0, 120),
      country: payload.country.trim().slice(0, 80),
      idType: payload.idType,
      idNumber: payload.idNumber.trim().slice(0, 64),
      defaultPayoutMethod: payload.defaultPayoutMethod,
      payoutDestination: payload.payoutDestination.trim().slice(0, 160),
      kycStatus: 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserAccounts(
  uid: string,
  onData: (accounts: FundedAccount[]) => void
): () => void {
  const path = 'fundedAccounts';
  const q = query(collection(db, path), where('userId', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: FundedAccount[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId),
          accountNumber: String(d.accountNumber),
          traderName: String(d.traderName),
          program: d.program as ChallengeProgramId,
          stage: d.stage as FundedAccount['stage'],
          status: d.status as FundedAccount['status'],
          bookMode: d.bookMode === 'A-Book' ? 'A-Book' : 'B-Book',
          platform: d.platform as TradingPlatform,
          initialBalance: Number(d.initialBalance),
          balance: Number(d.balance),
          equity: Number(d.equity),
          dayStartBalance: Number(d.dayStartBalance),
          profitSplitPct: Number(d.profitSplitPct),
          payoutCadenceDays: Number(d.payoutCadenceDays),
          dailyLossLimitPct: Number(d.dailyLossLimitPct),
          maxDrawdownPct: Number(d.maxDrawdownPct),
          profitTargetPct:
            d.profitTargetPct === null || d.profitTargetPct === undefined
              ? null
              : Number(d.profitTargetPct),
          minTradingDays: Number(d.minTradingDays),
          tradingDaysCount: Number(d.tradingDaysCount),
          breachReason: typeof d.breachReason === 'string' ? d.breachReason : undefined,
          lockedAt: typeof d.lockedAt === 'string' ? d.lockedAt : undefined,
          orderId: String(d.orderId || ''),
          createdAt: formatTimestamp(d.createdAt),
          equityHistory: Array.isArray(d.equityHistory)
            ? d.equityHistory.map((n: unknown) => Number(n))
            : [Number(d.initialBalance)],
          trades: [],
          payouts: [],
        };
      });
      items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function loadAccountTrades(
  accountId: string,
  uid: string
): Promise<SimulatedTrade[]> {
  const path = `fundedAccounts/${accountId}/trades`;
  try {
    const q = query(
      collection(db, 'fundedAccounts', accountId, 'trades'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const trades: SimulatedTrade[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        userId: String(d.userId),
        ticket: String(d.ticket),
        symbol: d.symbol as SimulatedTrade['symbol'],
        side: d.side as SimulatedTrade['side'],
        lots: Number(d.lots),
        entryPrice: Number(d.entryPrice),
        exitPrice: Number(d.exitPrice),
        pnl: Number(d.pnl),
        autoClosed: Boolean(d.autoClosed),
        closeReason: typeof d.closeReason === 'string' ? d.closeReason : undefined,
        openedAt: String(d.openedAt),
        closedAt: String(d.closedAt),
      };
    });
    trades.sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1));
    return trades;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeUserOrders(
  uid: string,
  onData: (orders: PaymentOrder[]) => void
): () => void {
  const path = 'paymentOrders';
  const q = query(collection(db, path), where('userId', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const orders: PaymentOrder[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId),
          traderName: String(d.traderName),
          program: d.program as PaidProgramId,
          accountSize: Number(d.accountSize) as AccountSize,
          platform: d.platform as TradingPlatform,
          amountUsd: Number(d.amountUsd),
          promoCode: typeof d.promoCode === 'string' ? d.promoCode : undefined,
          paymentMethod: d.paymentMethod as PaymentGatewayMethod,
          gatewayReference: String(d.gatewayReference),
          paymentStatus: d.paymentStatus as PaymentOrder['paymentStatus'],
          accountId: String(d.accountId),
          createdAt: formatTimestamp(d.createdAt),
        };
      });
      orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      onData(orders);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserPayouts(
  uid: string,
  onData: (payouts: PayoutRecord[]) => void
): () => void {
  const path = 'payoutRequests';
  const q = query(collection(db, path), where('userId', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const payouts: PayoutRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId),
          accountId: String(d.accountId),
          accountNumber: String(d.accountNumber),
          traderName: String(d.traderName),
          amount: Number(d.amountUsd),
          method: d.method as PayoutMethod,
          destination: String(d.destination || ''),
          status: d.status as PayoutRecord['status'],
          requestedAt: formatTimestamp(d.createdAt),
          reference: String(d.reference),
        };
      });
      payouts.sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1));
      onData(payouts);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserTickets(
  uid: string,
  onData: (tickets: SupportTicket[]) => void
): () => void {
  const path = 'supportTickets';
  const q = query(collection(db, path), where('userId', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const tickets: SupportTicket[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId),
          traderName: String(d.traderName),
          subject: String(d.subject),
          category: d.category as SupportTicket['category'],
          message: String(d.message),
          status: d.status as SupportTicket['status'],
          adminReply: String(d.adminReply || ''),
          aiAutoReply: typeof d.aiAutoReply === 'string' ? d.aiAutoReply : undefined,
          createdAt: formatTimestamp(d.createdAt),
        };
      });
      tickets.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      onData(tickets);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createSupportTicket(params: {
  uid: string;
  traderName: string;
  subject: string;
  category: SupportTicket['category'];
  message: string;
}): Promise<string> {
  const ticketId = `tkt-${Date.now()}`;
  const path = `supportTickets/${ticketId}`;
  try {
    await setDoc(doc(db, 'supportTickets', ticketId), {
      userId: params.uid,
      traderName: params.traderName.trim().slice(0, 120) || 'Trader',
      subject: params.subject.trim().slice(0, 160),
      category: params.category,
      message: params.message.trim().slice(0, 1500),
      status: 'Open',
      adminReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function attachTicketAiReply(
  ticketId: string,
  aiAutoReply: string
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      aiAutoReply: aiAutoReply.trim().slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrderAndAccountBatch(params: {
  uid: string;
  traderName: string;
  program: PaidProgramId;
  size: AccountSize;
  platform: TradingPlatform;
  amountUsd: number;
  profitSplitPct: number;
  payoutCadenceDays: number;
  promoCode?: string;
  paymentMethod: PaymentGatewayMethod;
  gatewayReference: string;
  paymentStatus: 'verified' | 'pending';
  ruleOverride?: ProgramRuleConfig;
}): Promise<{ account: FundedAccount; order: PaymentOrder }> {
  const ts = Date.now();
  const orderId = `ord-${ts}`;
  const accountId = `acc-${ts}`;
  const randNum = Math.floor(10000 + Math.random() * 89999);
  const sizePrefix = String(params.size / 1000).padStart(3, '0');
  const accountNumber = `AF-${sizePrefix}-${randNum}`;
  const spec = CHALLENGE_SPECS[params.program];
  const rules = params.ruleOverride ?? {
    phase1TargetPct: spec.phase1TargetPct,
    phase2TargetPct: spec.phase2TargetPct,
    dailyLossPct: spec.dailyLossPct,
    maxDrawdownPct: spec.maxDrawdownPct,
    minTradingDays: spec.minTradingDays,
    baseSplitPct: spec.baseSplitPct,
    payoutCadenceDays: spec.payoutCadenceDays,
  };
  const stage: FundedAccount['stage'] =
    params.program === 'instant' ? 'Funded' : 'Phase 1';

  const cleanTrader = params.traderName.trim().slice(0, 120);
  const cleanRef = params.gatewayReference
    .trim()
    .replace(/[/\s]+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 120);
  if (cleanRef.length < 4) {
    throw new Error('Invalid payment transaction reference.');
  }
  const refKey = cleanRef.toUpperCase();
  const cleanPromo = (params.promoCode || '').trim().toUpperCase().slice(0, 32);

  try {
    const batch = writeBatch(db);

    const orderDoc: Record<string, unknown> = {
      userId: params.uid,
      traderName: cleanTrader,
      program: params.program,
      accountSize: params.size,
      platform: params.platform,
      amountUsd: params.amountUsd,
      paymentMethod: params.paymentMethod,
      gatewayReference: cleanRef,
      paymentStatus: params.paymentStatus,
      accountId,
      createdAt: serverTimestamp(),
    };
    if (cleanPromo) {
      orderDoc.promoCode = cleanPromo;
    }

    batch.set(doc(db, 'paymentOrders', orderId), orderDoc);
    batch.set(doc(db, 'usedPaymentRefs', refKey), {
      userId: params.uid,
      orderId,
      gatewayReference: cleanRef,
      paymentMethod: params.paymentMethod,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'fundedAccounts', accountId), {
      userId: params.uid,
      accountNumber,
      traderName: cleanTrader,
      program: params.program,
      stage,
      status: 'Active',
      bookMode: 'B-Book',
      platform: params.platform,
      initialBalance: params.size,
      balance: params.size,
      equity: params.size,
      dayStartBalance: params.size,
      profitSplitPct: params.profitSplitPct,
      payoutCadenceDays: params.payoutCadenceDays,
      dailyLossLimitPct: rules.dailyLossPct,
      maxDrawdownPct: rules.maxDrawdownPct,
      profitTargetPct: rules.phase1TargetPct,
      minTradingDays: rules.minTradingDays,
      tradingDaysCount: 0,
      equityHistory: [params.size],
      orderId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const today = new Date().toISOString().slice(0, 10);
    return {
      order: {
        id: orderId,
        userId: params.uid,
        traderName: cleanTrader,
        program: params.program,
        accountSize: params.size,
        platform: params.platform,
        amountUsd: params.amountUsd,
        promoCode: cleanPromo || undefined,
        paymentMethod: params.paymentMethod,
        gatewayReference: cleanRef,
        paymentStatus: params.paymentStatus,
        accountId,
        createdAt: today,
      },
      account: {
        id: accountId,
        userId: params.uid,
        accountNumber,
        traderName: cleanTrader,
        program: params.program,
        stage,
        status: 'Active',
        bookMode: 'B-Book',
        platform: params.platform,
        initialBalance: params.size,
        balance: params.size,
        equity: params.size,
        dayStartBalance: params.size,
        profitSplitPct: params.profitSplitPct,
        payoutCadenceDays: params.payoutCadenceDays,
        dailyLossLimitPct: rules.dailyLossPct,
        maxDrawdownPct: rules.maxDrawdownPct,
        profitTargetPct: rules.phase1TargetPct,
        minTradingDays: rules.minTradingDays,
        tradingDaysCount: 0,
        orderId,
        createdAt: today,
        equityHistory: [params.size],
        trades: [],
        payouts: [],
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `paymentOrders/${orderId}`);
  }
}

export async function recordTradeExecution(params: {
  uid: string;
  accountId: string;
  trade: SimulatedTrade;
  nextBalance: number;
  nextEquity: number;
  nextStatus: FundedAccount['status'];
  nextTradingDaysCount: number;
  nextEquityHistory: number[];
  breachReason?: string;
  lockedAt?: string;
}): Promise<void> {
  const tradeId = `tr-${Date.now()}`;
  const boundedHistory = params.nextEquityHistory.slice(-100);
  try {
    const batch = writeBatch(db);

    const tradePayload: Record<string, unknown> = {
      userId: params.uid,
      ticket: params.trade.ticket.slice(0, 32),
      symbol: params.trade.symbol,
      side: params.trade.side,
      lots: params.trade.lots,
      entryPrice: params.trade.entryPrice,
      exitPrice: params.trade.exitPrice,
      pnl: params.trade.pnl,
      openedAt: params.trade.openedAt.slice(0, 40),
      closedAt: params.trade.closedAt.slice(0, 40),
      createdAt: serverTimestamp(),
    };
    if (params.trade.autoClosed !== undefined) {
      tradePayload.autoClosed = Boolean(params.trade.autoClosed);
    }
    if (params.trade.closeReason) {
      tradePayload.closeReason = params.trade.closeReason.slice(0, 160);
    }

    batch.set(doc(db, 'fundedAccounts', params.accountId, 'trades', tradeId), tradePayload);

    const accountUpdate: Record<string, unknown> = {
      balance: params.nextBalance,
      equity: params.nextEquity,
      status: params.nextStatus,
      tradingDaysCount: params.nextTradingDaysCount,
      equityHistory: boundedHistory,
      updatedAt: serverTimestamp(),
    };
    if (params.nextStatus === 'Breached' && params.breachReason) {
      accountUpdate.breachReason = params.breachReason.slice(0, 200);
      accountUpdate.lockedAt = (
        params.lockedAt || new Date().toISOString().slice(0, 16).replace('T', ' ')
      ).slice(0, 40);
    }

    batch.update(doc(db, 'fundedAccounts', params.accountId), accountUpdate);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `fundedAccounts/${params.accountId}`
    );
  }
}

export async function advanceAccountStage(params: {
  accountId: string;
  nextStage: FundedAccount['stage'];
  initialBalance: number;
  nextTargetPct: number | null;
}): Promise<void> {
  const path = `fundedAccounts/${params.accountId}`;
  try {
    await updateDoc(doc(db, 'fundedAccounts', params.accountId), {
      stage: params.nextStage,
      status: 'Active',
      balance: params.initialBalance,
      equity: params.initialBalance,
      dayStartBalance: params.initialBalance,
      profitTargetPct: params.nextTargetPct,
      tradingDaysCount: 0,
      equityHistory: [params.initialBalance],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitPayoutRequest(params: {
  uid: string;
  account: FundedAccount;
  amountUsd: number;
  method: PayoutMethod;
  destination: string;
}): Promise<void> {
  const payoutId = `pay-${Date.now()}`;
  const reference = `REQ-${Math.floor(10000 + Math.random() * 89999)}`;

  try {
    // Payout requests enter 'Processing' without deducting balance until Admin approves & settles.
    await setDoc(doc(db, 'payoutRequests', payoutId), {
      userId: params.uid,
      accountId: params.account.id,
      accountNumber: params.account.accountNumber,
      traderName: params.account.traderName.slice(0, 120),
      amountUsd: params.amountUsd,
      method: params.method,
      destination: params.destination.trim().slice(0, 160),
      status: 'Processing',
      reference,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payoutRequests/${payoutId}`);
  }
}

// --- Admin Desk Operations ---
export async function loadAdminSnapshot(): Promise<{
  orders: PaymentOrder[];
  payouts: PayoutRecord[];
  accounts: FundedAccount[];
  tickets: SupportTicket[];
  kycList: KycProfile[];
}> {
  try {
    const [ordSnap, paySnap, accSnap, tktSnap, kycSnap] = await Promise.all([
      getDocs(query(collection(db, 'paymentOrders'), limit(40))),
      getDocs(query(collection(db, 'payoutRequests'), limit(40))),
      getDocs(query(collection(db, 'fundedAccounts'), limit(40))),
      getDocs(query(collection(db, 'supportTickets'), limit(40))),
      getDocs(query(collectionGroup(db, 'private'), limit(40))),
    ]);

    const orders: PaymentOrder[] = ordSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        traderName: String(data.traderName),
        program: data.program as PaidProgramId,
        accountSize: Number(data.accountSize) as AccountSize,
        platform: data.platform as TradingPlatform,
        amountUsd: Number(data.amountUsd),
        promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
        paymentMethod: data.paymentMethod as PaymentGatewayMethod,
        gatewayReference: String(data.gatewayReference),
        paymentStatus: data.paymentStatus as PaymentOrder['paymentStatus'],
        accountId: String(data.accountId),
        createdAt: formatTimestamp(data.createdAt),
      };
    });

    const payouts: PayoutRecord[] = paySnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        accountId: String(data.accountId),
        accountNumber: String(data.accountNumber),
        traderName: String(data.traderName),
        amount: Number(data.amountUsd),
        method: data.method as PayoutMethod,
        destination: String(data.destination || ''),
        status: data.status as PayoutRecord['status'],
        requestedAt: formatTimestamp(data.createdAt),
        reference: String(data.reference),
      };
    });

    const accounts: FundedAccount[] = accSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        accountNumber: String(data.accountNumber),
        traderName: String(data.traderName),
        program: data.program as ChallengeProgramId,
        stage: data.stage as FundedAccount['stage'],
        status: data.status as FundedAccount['status'],
        bookMode: data.bookMode === 'A-Book' ? 'A-Book' : 'B-Book',
        platform: data.platform as TradingPlatform,
        initialBalance: Number(data.initialBalance),
        balance: Number(data.balance),
        equity: Number(data.equity),
        dayStartBalance: Number(data.dayStartBalance),
        profitSplitPct: Number(data.profitSplitPct),
        payoutCadenceDays: Number(data.payoutCadenceDays),
        dailyLossLimitPct: Number(data.dailyLossLimitPct),
        maxDrawdownPct: Number(data.maxDrawdownPct),
        profitTargetPct:
          data.profitTargetPct === null || data.profitTargetPct === undefined
            ? null
            : Number(data.profitTargetPct),
        minTradingDays: Number(data.minTradingDays),
        tradingDaysCount: Number(data.tradingDaysCount),
        breachReason:
          typeof data.breachReason === 'string' ? data.breachReason : undefined,
        lockedAt: typeof data.lockedAt === 'string' ? data.lockedAt : undefined,
        orderId: String(data.orderId || ''),
        createdAt: formatTimestamp(data.createdAt),
        equityHistory: Array.isArray(data.equityHistory)
          ? data.equityHistory.map((n: unknown) => Number(n))
          : [Number(data.initialBalance)],
        trades: [],
        payouts: [],
      };
    });

    const tickets: SupportTicket[] = tktSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        traderName: String(data.traderName),
        subject: String(data.subject),
        category: data.category as SupportTicket['category'],
        message: String(data.message),
        status: data.status as SupportTicket['status'],
        adminReply: String(data.adminReply || ''),
        aiAutoReply: typeof data.aiAutoReply === 'string' ? data.aiAutoReply : undefined,
        createdAt: formatTimestamp(data.createdAt),
      };
    });

    const kycList: KycProfile[] = kycSnap.docs.map((d) => {
      const data = d.data();
      return {
        userId: String(data.userId),
        email: typeof data.email === 'string' ? data.email : '',
        fullName: String(data.fullName || ''),
        country: String(data.country || ''),
        idType: (data.idType as KycProfile['idType']) || 'NID',
        idNumber: String(data.idNumber || ''),
        defaultPayoutMethod: (data.defaultPayoutMethod as PayoutMethod) || 'bKash',
        payoutDestination: String(data.payoutDestination || ''),
        kycStatus: (data.kycStatus as KycProfile['kycStatus']) || 'pending',
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });

    return { orders, payouts, accounts, tickets, kycList };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_snapshot');
  }
}

export async function adminUpdateOrderStatus(
  orderId: string,
  paymentStatus: PaymentOrder['paymentStatus']
): Promise<void> {
  const path = `paymentOrders/${orderId}`;
  try {
    await updateDoc(doc(db, 'paymentOrders', orderId), { paymentStatus });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdatePayoutStatus(
  payout: PayoutRecord,
  status: PayoutRecord['status'],
  reference: string,
  matchedAccount?: FundedAccount
): Promise<{ nextBalance?: number }> {
  const path = `payoutRequests/${payout.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payoutRequests', payout.id), {
      status,
      reference: reference.trim().slice(0, 64),
      updatedAt: serverTimestamp(),
    });

    let nextBalance: number | undefined;
    if (
      status === 'Settled' &&
      payout.status !== 'Settled' &&
      matchedAccount &&
      matchedAccount.balance > matchedAccount.initialBalance
    ) {
      const grossEquivalent = Math.round(
        (payout.amount * 100) / Math.max(1, matchedAccount.profitSplitPct)
      );
      nextBalance = Math.max(
        matchedAccount.initialBalance,
        matchedAccount.balance - grossEquivalent
      );
      const nextHistory = [...matchedAccount.equityHistory, nextBalance].slice(-100);
      batch.update(doc(db, 'fundedAccounts', matchedAccount.id), {
        balance: nextBalance,
        equity: nextBalance,
        dayStartBalance: nextBalance,
        equityHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { nextBalance };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminIssueManualPayout(params: {
  account: FundedAccount;
  amountUsd: number;
  method: PayoutMethod;
  destination: string;
  reference: string;
}): Promise<PayoutRecord> {
  const payoutId = `pay-${Date.now()}`;
  const cleanRef =
    params.reference.trim().slice(0, 64) ||
    `ADM-${Math.floor(100000 + Math.random() * 899999)}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'payoutRequests', payoutId), {
      userId: params.account.userId || '',
      accountId: params.account.id,
      accountNumber: params.account.accountNumber,
      traderName: params.account.traderName.slice(0, 120),
      amountUsd: Math.round(params.amountUsd),
      method: params.method,
      destination: params.destination.trim().slice(0, 160),
      status: 'Settled',
      reference: cleanRef,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const grossEquivalent = Math.round(
      (params.amountUsd * 100) / Math.max(1, params.account.profitSplitPct)
    );
    const nextBalance = Math.max(
      params.account.initialBalance,
      params.account.balance - grossEquivalent
    );
    const nextHistory = [...params.account.equityHistory, nextBalance].slice(-100);
    batch.update(doc(db, 'fundedAccounts', params.account.id), {
      balance: nextBalance,
      equity: nextBalance,
      dayStartBalance: nextBalance,
      equityHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      id: payoutId,
      userId: params.account.userId,
      accountId: params.account.id,
      accountNumber: params.account.accountNumber,
      traderName: params.account.traderName,
      amount: Math.round(params.amountUsd),
      method: params.method,
      destination: params.destination.trim(),
      status: 'Settled',
      requestedAt: new Date().toISOString().slice(0, 10),
      reference: cleanRef,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payoutRequests/${payoutId}`);
  }
}

export async function adminUpdateAccount(params: {
  accountId: string;
  stage: FundedAccount['stage'];
  status: FundedAccount['status'];
  bookMode: BookMode;
  balance: number;
  profitSplitPct: number;
  payoutCadenceDays: number;
  dailyLossLimitPct: number;
  maxDrawdownPct: number;
  equityHistory: number[];
  breachReason?: string;
}): Promise<void> {
  const path = `fundedAccounts/${params.accountId}`;
  try {
    const cleanBalance = Math.max(0, Math.round(params.balance));
    const nextHistory = [...params.equityHistory, cleanBalance].slice(-100);
    await updateDoc(doc(db, 'fundedAccounts', params.accountId), {
      stage: params.stage,
      status: params.status,
      bookMode: params.bookMode,
      balance: cleanBalance,
      equity: cleanBalance,
      dayStartBalance: cleanBalance,
      profitSplitPct: Math.min(95, Math.max(0, Number(params.profitSplitPct))),
      payoutCadenceDays: Math.min(30, Math.max(1, Number(params.payoutCadenceDays))),
      dailyLossLimitPct: Math.min(10, Math.max(1, Number(params.dailyLossLimitPct))),
      maxDrawdownPct: Math.min(20, Math.max(2, Number(params.maxDrawdownPct))),
      equityHistory: nextHistory,
      breachReason:
        params.status === 'Breached'
          ? (params.breachReason || 'Locked by Admin').slice(0, 200)
          : null,
      lockedAt:
        params.status === 'Breached'
          ? new Date().toISOString().slice(0, 16).replace('T', ' ')
          : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateKycStatus(
  uid: string,
  kycStatus: KycProfile['kycStatus']
): Promise<void> {
  const path = `users/${uid}/private/kyc`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'kyc'), {
      kycStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResolveSupportTicket(
  ticketId: string,
  adminReply: string
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      status: 'Resolved',
      adminReply: adminReply.trim().slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResetBreachedAccount(
  accountId: string,
  initialBalance: number
): Promise<void> {
  const path = `fundedAccounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'fundedAccounts', accountId), {
      status: 'Active',
      balance: initialBalance,
      equity: initialBalance,
      dayStartBalance: initialBalance,
      tradingDaysCount: 0,
      equityHistory: [initialBalance],
      breachReason: null,
      lockedAt: null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
