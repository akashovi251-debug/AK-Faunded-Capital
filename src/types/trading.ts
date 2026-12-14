export type Language = 'bn' | 'en';

export type ViewMode = 'landing' | 'portal' | 'admin';

export type ChallengeProgramId = 'two-step' | 'one-step' | 'instant' | 'free-trial';

export type PaidProgramId = 'two-step' | 'one-step' | 'instant';

export type AccountSize = 5000 | 10000 | 25000 | 50000 | 100000 | 200000;

export type TradingPlatform = 'MetaTrader 5' | 'cTrader' | 'Match-Trader';

export type PaymentGatewayMethod =
  | 'bKash'
  | 'Nagad'
  | 'USDT (BEP20)'
  | 'Bank Transfer'
  | 'Card / Stripe'
  | 'USDT (TRC20)'
  | 'Wise';

export type PayoutMethod =
  | 'bKash'
  | 'Nagad'
  | 'USDT (BEP20)'
  | 'USDT (TRC20)'
  | 'Wise'
  | 'Bank Wire';

export interface ChallengeRuleSpec {
  id: ChallengeProgramId;
  phase1TargetPct: number | null;
  phase2TargetPct: number | null;
  dailyLossPct: number;
  maxDrawdownPct: number;
  drawdownType: 'Balance-Based' | 'Equity Trailing';
  minTradingDays: number;
  leverage: string;
  baseSplitPct: number;
  payoutCadenceDays: number;
  feesBySize: Record<AccountSize, number>;
  originalFeesBySize?: Partial<Record<AccountSize, number>>;
}

export interface SimulatedTrade {
  id: string;
  userId?: string;
  ticket: string;
  symbol: 'EUR/USD' | 'XAU/USD' | 'NAS100' | 'GBP/JPY' | 'BTC/USD';
  side: 'Buy' | 'Sell';
  lots: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  autoClosed?: boolean;
  closeReason?: string;
  openedAt: string;
  closedAt: string;
}

export interface OpenPosition {
  id: string;
  ticket: string;
  symbol: SimulatedTrade['symbol'];
  side: 'Buy' | 'Sell';
  lots: number;
  entryPrice: number;
  currentPrice: number;
  floatingPnl: number;
  openedAt: string;
}

export interface PayoutRecord {
  id: string;
  userId?: string;
  accountId?: string;
  accountNumber?: string;
  traderName?: string;
  amount: number;
  method: PayoutMethod;
  destination?: string;
  status: 'Settled' | 'Processing' | 'Rejected';
  requestedAt: string;
  reference: string;
}

export interface PaymentOrder {
  id: string;
  userId: string;
  traderName: string;
  program: PaidProgramId;
  accountSize: AccountSize;
  platform: TradingPlatform;
  amountUsd: number;
  promoCode?: string;
  paymentMethod: PaymentGatewayMethod;
  gatewayReference: string;
  paymentStatus: 'verified' | 'pending' | 'refunded';
  accountId: string;
  createdAt: string;
}

export interface KycProfile {
  userId: string;
  email?: string;
  fullName: string;
  country: string;
  idType: 'NID' | 'Passport' | 'Driving License';
  idNumber: string;
  defaultPayoutMethod: PayoutMethod;
  payoutDestination: string;
  kycStatus: 'unverified' | 'pending' | 'verified';
  updatedAt?: string;
}

export type BookMode = 'B-Book' | 'A-Book';

export interface FundedAccount {
  id: string;
  userId?: string;
  accountNumber: string;
  traderName: string;
  program: ChallengeProgramId;
  stage: 'Phase 1' | 'Phase 2' | 'Funded' | 'Free Trial';
  status: 'Active' | 'Target Met' | 'Breached';
  bookMode?: BookMode;
  platform: TradingPlatform;
  initialBalance: number;
  balance: number;
  equity: number;
  dayStartBalance: number;
  profitSplitPct: number;
  payoutCadenceDays: number;
  dailyLossLimitPct: number;
  maxDrawdownPct: number;
  profitTargetPct: number | null;
  minTradingDays: number;
  tradingDaysCount: number;
  breachReason?: string;
  lockedAt?: string;
  orderId?: string;
  createdAt: string;
  equityHistory: number[];
  trades: SimulatedTrade[];
  payouts: PayoutRecord[];
}

export interface SupportTicket {
  id: string;
  userId: string;
  traderName: string;
  subject: string;
  category: 'Payout' | 'Payment Gateway' | 'Trading Rules' | 'Account Reset' | 'KYC';
  message: string;
  status: 'Open' | 'Resolved';
  adminReply: string;
  aiAutoReply?: string;
  createdAt: string;
}

export interface VerifiedPayoutItem {
  id: string;
  traderCode: string;
  country: string;
  accountSize: number;
  payoutAmount: number;
  method: PayoutMethod;
  processingHours: number;
  settledDate: string;
}

export interface ProgramRuleConfig {
  phase1TargetPct: number | null;
  phase2TargetPct: number | null;
  dailyLossPct: number;
  maxDrawdownPct: number;
  minTradingDays: number;
  baseSplitPct: number;
  payoutCadenceDays: number;
}

export interface SiteConfig {
  brandName: string;
  announcementBn: string;
  announcementEn: string;
  heroHeadlineBn: string;
  heroHeadlineEn: string;
  heroSubheadlineBn: string;
  heroSubheadlineEn: string;
  footerCopyright: string;
  allowNewOrders: boolean;
  allowFreeTrial: boolean;
  payoutsEnabled: boolean;
  requireKycForPayout: boolean;
  bkashEnabled: boolean;
  bkashNumber: string;
  nagadEnabled: boolean;
  nagadNumber: string;
  binanceEnabled: boolean;
  binanceAddress: string;
  binanceNetwork: string;
  bankEnabled: boolean;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bdtRate: number;
  promoCode: string;
  promoDiscountPct: number;
  payoutReservePct?: number;
  appDownloadUrl?: string;
  programFees: Record<PaidProgramId, Record<AccountSize, number>>;
  programRules: Record<PaidProgramId, ProgramRuleConfig>;
}
