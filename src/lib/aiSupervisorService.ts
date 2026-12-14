import { auth } from './firebase';
import {
  FundedAccount,
  Language,
  PaymentOrder,
  PayoutRecord,
  SupportTicket,
} from '../types/trading';

export interface AiDeskAuditResult {
  summary: string;
  orderActions: Array<{
    orderId: string;
    decision: string;
    reason: string;
  }>;
  payoutActions: Array<{
    payoutId: string;
    decision: string;
    reason: string;
  }>;
  ticketActions: Array<{
    ticketId: string;
    decision: string;
    reply: string;
  }>;
  riskAlerts: Array<{
    accountNumber: string;
    riskLevel: string;
    note: string;
  }>;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    } catch {
      // Proceed without token; protected endpoints enforce 401 cleanly
    }
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response fallback
  }

  if (!res.ok) {
    const errMsg =
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `AI supervisor error (${res.status})`;
    throw new Error(errMsg);
  }

  return data as unknown as T;
}

export async function askTraderAiSupervisor(params: {
  lang: Language;
  message: string;
  accountSummary?: Record<string, unknown>;
}): Promise<{ reply: string }> {
  return postJson<{ reply: string }>('/api/ai/trader-advisor', params);
}

export async function requestAiSupportReply(params: {
  lang: Language;
  category: SupportTicket['category'];
  subject: string;
  message: string;
  accountSummary?: Record<string, unknown>;
}): Promise<{ reply: string; needsHumanAdmin: boolean; ruleCited: string }> {
  return postJson<{
    reply: string;
    needsHumanAdmin: boolean;
    ruleCited: string;
  }>('/api/ai/support-reply', params);
}

export async function runAiAdminDeskAudit(params: {
  lang: Language;
  orders: PaymentOrder[];
  payouts: PayoutRecord[];
  accounts: FundedAccount[];
  tickets: SupportTicket[];
}): Promise<AiDeskAuditResult> {
  return postJson<AiDeskAuditResult>('/api/ai/supervise-desk', {
    lang: params.lang,
    orders: params.orders.map((o) => ({
      id: o.id,
      traderName: o.traderName,
      program: o.program,
      accountSize: o.accountSize,
      amountUsd: o.amountUsd,
      paymentMethod: o.paymentMethod,
      gatewayReference: o.gatewayReference,
      paymentStatus: o.paymentStatus,
    })),
    payouts: params.payouts.map((p) => ({
      id: p.id,
      accountId: p.accountId,
      accountNumber: p.accountNumber,
      traderName: p.traderName,
      amount: p.amount,
      method: p.method,
      status: p.status,
    })),
    accounts: params.accounts.map((a) => ({
      id: a.id,
      accountNumber: a.accountNumber,
      traderName: a.traderName,
      program: a.program,
      stage: a.stage,
      status: a.status,
      initialBalance: a.initialBalance,
      balance: a.balance,
      equity: a.equity,
      dailyLossLimitPct: a.dailyLossLimitPct,
      maxDrawdownPct: a.maxDrawdownPct,
      breachReason: a.breachReason,
    })),
    tickets: params.tickets.map((t) => ({
      id: t.id,
      traderName: t.traderName,
      category: t.category,
      subject: t.subject,
      message: t.message,
      status: t.status,
    })),
  });
}

export async function verifyDepositWithAi(params: {
  lang: Language;
  paymentMethod: string;
  gatewayReference: string;
  amountUsd: number;
  program: string;
  size: number;
}): Promise<{ decision: 'verified' | 'pending' | 'rejected'; reason: string }> {
  return postJson<{ decision: 'verified' | 'pending' | 'rejected'; reason: string }>(
    '/api/ai/verify-deposit',
    params
  );
}

