# Security Specification — AK Faunded Capital

## 1. Data & Server Security Invariants
- Every `fundedAccount`, `paymentOrder`, `payoutRequest`, `supportTicket`, `usedPaymentRef`, and `userPrivateKyc` document belongs to an authenticated, email-verified user (`userId == request.auth.uid`).
- Backend AI endpoints authenticate callers cryptographically via RS256 Firebase ID Tokens (`verifyFirebaseIdToken`) and enforce per-UID/IP sliding-window rate limits:
  - `/api/ai/supervise-desk` strictly requires verified Admin privileges (`401`/`403`).
  - `/api/ai/support-reply` and `/api/ai/verify-deposit` strictly require verified signed-in users (`401`).
  - `/api/ai/verify-deposit` ignores any client-supplied Binance address, loads the authoritative BEP20 wallet and challenge fee schedule directly from Firestore (`siteSettings/global`), and rejects underpriced orders (`400`).
- Personal MFS (`bKash`, `Nagad`) and `Bank Transfer` deposits can ONLY be created with `paymentStatus == 'pending'` at database level; only verified on-chain `USDT (BEP20)` `0x...` (64 hex) transactions may start as `'verified'` on creation.
- Every `paymentOrder` must atomically claim a unique uppercase `/usedPaymentRefs/{REF}` sentinel document so the same `TrxID` or `TXID` can never be replayed across different accounts.
- `paymentOrders.create` validates challenge size `[5000..200000]`, active `allowNewOrders`, promo code match, and authoritative minimum fee from `/siteSettings/global` (or safe tier floor fallback when uninitialized).
- A paid `fundedAccount` can ONLY be created atomically alongside its matching `paymentOrder` (`userId`, `accountId`, `program`, `accountSize`), with initial `balance == equity == dayStartBalance == initialBalance`, `tradingDaysCount == 0`, strict initial stage (`Funded` for `instant`, `Phase 1` for 1-Step/2-Step), and valid firm risk parameters.
- A one-time Free `$10,000` Demo Trial account (`program == 'free-trial'`) can ONLY be created atomically alongside `/freeTrialClaims/{uid}` when `/freeTrialClaims/{uid}` did not previously exist and `allowFreeTrial == true`.
- Trading (`trades.create`, `fundedAccounts.update`) and stage progression are blocked on any paid account whose `paymentOrder` does not have `paymentStatus == 'verified'`, and blocked permanently once `status == 'Breached'` (until Admin reset).
- Trade balance updates are bounded per execution (`+50% initialBalance` step cap, `3x` max cap), `Target Met` requires balance >= target and `tradingDaysCount >= minTradingDays`, and stage advancement cannot skip `Phase 2` on `two-step` challenges.
- A `payoutRequest` can ONLY be created by its owner against an active, verified-deposit `Funded` account when `payoutsEnabled == true` (and `kycStatus == 'verified'` if `requireKycForPayout == true`), within available profit-split balance, and can ONLY be settled or rejected by human Admin (who alone adjusts post-payout balance).
- Global `/siteSettings/global` is publicly readable (`get`) for consistent storefront rendering and strictly writable ONLY by Admin.
