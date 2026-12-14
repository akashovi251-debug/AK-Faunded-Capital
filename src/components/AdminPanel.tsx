import { useEffect, useState } from 'react';
import { Check, RefreshCw, XCircle } from 'lucide-react';
import {
  adminResetBreachedAccount,
  adminResolveSupportTicket,
  adminUpdateOrderStatus,
  adminUpdatePayoutStatus,
  loadAdminSnapshot,
} from '../lib/firestoreService';
import {
  FundedAccount,
  Language,
  PaymentOrder,
  PayoutRecord,
  SupportTicket,
} from '../types/trading';

interface AdminPanelProps {
  lang: Language;
  onBackToOverview: () => void;
}

export function AdminPanel({ lang, onBackToOverview }: AdminPanelProps) {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [accounts, setAccounts] = useState<FundedAccount[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'orders' | 'payouts' | 'accounts' | 'tickets'>('orders');

  const refresh = async () => {
    setLoading(true);
    try {
      const snap = await loadAdminSnapshot();
      setOrders(snap.orders);
      setPayouts(snap.payouts);
      setAccounts(snap.accounts);
      setTickets(snap.tickets);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const totalRevenue = orders
    .filter((o) => o.paymentStatus === 'verified')
    .reduce((sum, o) => sum + o.amountUsd, 0);

  const pendingPayoutsCount = payouts.filter((p) => p.status === 'Processing').length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;

  const handleSetOrderStatus = async (
    orderId: string,
    status: PaymentOrder['paymentStatus']
  ) => {
    await adminUpdateOrderStatus(orderId, status);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, paymentStatus: status } : o))
    );
  };

  const handleSetPayoutStatus = async (
    payoutId: string,
    status: PayoutRecord['status']
  ) => {
    const ref = `AF-TX-${Math.floor(100000 + Math.random() * 899999)}`;
    await adminUpdatePayoutStatus(payoutId, status, ref);
    setPayouts((prev) =>
      prev.map((p) => (p.id === payoutId ? { ...p, status, reference: ref } : p))
    );
  };

  const handleResolveTicket = async (ticketId: string) => {
    const reply = (replyDrafts[ticketId] || 'Resolved by AK Faunded Capital Desk.').trim();
    await adminResolveSupportTicket(ticketId, reply);
    setTickets((prev) =>
      prev.map((tk) =>
        tk.id === ticketId ? { ...tk, status: 'Resolved', adminReply: reply } : tk
      )
    );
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

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#1E2633]">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">
            {lang === 'bn'
              ? 'AK Faunded Capital — অ্যাডমিন ও পেমেন্ট ডেস্ক'
              : 'AK Faunded Capital — Admin & Settlement Desk'}
          </h1>
          <p className="text-xs text-[#8B98A9] mt-1">
            {lang === 'bn'
              ? 'লাইভ পেমেন্ট গেটওয়ে অর্ডার, ১০-দিনের পেআউট রিকোয়েস্ট, ফ্রি ট্রায়াল ও সাপোর্ট টিকিট পরিচালনা করুন।'
              : 'Manage live gateway orders, 10-day payout settlement requests, trials, and support tickets.'}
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
          <div className="text-xs text-[#8B98A9]">Pending Payout Requests</div>
          <div className="text-2xl font-bold font-mono-tabular text-amber-400 mt-1">
            {pendingPayoutsCount}
          </div>
        </div>
        <div className="rounded-xl border border-[#1E2633] bg-[#11161D] p-5">
          <div className="text-xs text-[#8B98A9]">Open Support Tickets</div>
          <div className="text-2xl font-bold font-mono-tabular text-[#F8FAFC] mt-1">
            {openTicketsCount}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#11161D] border border-[#1E2633] rounded-lg w-fit">
        {(
          [
            { id: 'orders', label: `Payment Orders (${orders.length})` },
            { id: 'payouts', label: `Payout Requests (${payouts.length})` },
            { id: 'accounts', label: `Accounts (${accounts.length})` },
            { id: 'tickets', label: `Support Tickets (${tickets.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#1E2633] text-[#F8FAFC]'
                : 'text-[#8B98A9] hover:text-[#CBD5E1]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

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
                    <td className="py-2 px-4 text-right space-x-2">
                      {ord.paymentStatus !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => void handleSetOrderStatus(ord.id, 'verified')}
                          className="text-emerald-400 hover:underline cursor-pointer"
                        >
                          Verify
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

      {tab === 'payouts' && (
        <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                <th className="py-3 px-4">Trader</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Method & Destination</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2633] text-xs">
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#8B98A9]">
                    No payout requests submitted yet.
                  </td>
                </tr>
              ) : (
                payouts.map((pay) => (
                  <tr key={pay.id} className="hover:bg-[#141B24] h-11">
                    <td className="py-2 px-4 text-[#F1F5F9]">{pay.traderName}</td>
                    <td className="py-2 px-4 font-mono-tabular text-[#CBD5E1]">
                      {pay.accountNumber}
                    </td>
                    <td className="py-2 px-4 text-[#CBD5E1]">
                      {pay.method} · {pay.destination}
                    </td>
                    <td className="py-2 px-4 text-amber-400 font-medium">
                      {pay.status}
                    </td>
                    <td className="py-2 px-4 text-right font-mono-tabular font-semibold text-emerald-400">
                      ${pay.amount.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-4 text-right">
                      {pay.status === 'Processing' && (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSetPayoutStatus(pay.id, 'Settled')}
                            className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Settle</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSetPayoutStatus(pay.id, 'Rejected')}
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
      )}

      {tab === 'accounts' && (
        <div className="overflow-x-auto rounded-xl border border-[#1E2633] bg-[#11161D]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2633] text-xs text-[#8B98A9]">
                <th className="py-3 px-4">Account #</th>
                <th className="py-3 px-4">Trader</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Status & Rule Lock</th>
                <th className="py-3 px-4 text-right">Initial</th>
                <th className="py-3 px-4 text-right">Balance</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2633] text-xs">
              {accounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-[#141B24] h-11">
                  <td className="py-2 px-4 font-mono-tabular text-[#CBD5E1]">
                    {acc.accountNumber}
                  </td>
                  <td className="py-2 px-4 text-[#F1F5F9]">{acc.traderName}</td>
                  <td className="py-2 px-4 text-[#CBD5E1]">{acc.stage}</td>
                  <td className="py-2 px-4">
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
                      <div className="text-[11px] text-[#8B98A9] max-w-[260px] truncate">
                        {acc.breachReason}
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-4 text-right font-mono-tabular text-[#94A3B8]">
                    ${acc.initialBalance.toLocaleString('en-US')}
                  </td>
                  <td className="py-2 px-4 text-right font-mono-tabular font-semibold text-[#F8FAFC]">
                    ${acc.balance.toLocaleString('en-US')}
                  </td>
                  <td className="py-2 px-4 text-right">
                    {acc.status === 'Breached' && (
                      <button
                        type="button"
                        onClick={() => void handleResetBreached(acc)}
                        className="text-emerald-400 hover:underline cursor-pointer"
                      >
                        Unlock & Reset
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
    </section>
  );
}
