# Security Summary

A full-stack security audit and hardening pass was completed across the API backend, Firestore security rules, and client payment/trading integration layers.

## Key Risks Closed
1. **Unauthenticated & Unprotected AI API Routes**:
   - **Risk**: Server routes (`/api/ai/supervise-desk`, `/api/ai/support-reply`, `/api/ai/verify-deposit`, and `/api/ai/trader-advisor`) previously accepted unauthenticated requests, lacked rate limiting, and trusted client-supplied `expectedBinanceAddress` and `amountUsd` values during deposit verification.
   - **Fix**: Added RS256 cryptographic Firebase ID Token verification (`verifyFirebaseIdToken`) using Google's public certificates and strict per-user/IP sliding-window rate limits. Admin desk audits now strictly enforce Admin privileges (`401`/`403`), support and deposit verification require verified Google sign-in (`401`), client wallet overrides are ignored in favor of authoritative Firestore `siteSettings/global` configuration, underpriced orders are rejected (`400`), untrusted user prompts are sandboxed in delimiters, and `x-powered-by` is stripped alongside iframe-compatible security headers.
2. **Self-Verified Deposit & Price/Size Spoofing in Firestore**:
   - **Risk**: Direct database writes could previously submit `bKash`, `Nagad`, or `Bank Transfer` orders pre-marked as `'verified'`, submit `$1` orders for `$200,000` accounts, apply hardcoded promo fallbacks, or bind a small paid order to a larger funded account.
   - **Fix**: Enforced in database rules that only on-chain `USDT (BEP20)` `0x...` (64-hex) hashes may start `'verified'` while all personal MFS/Bank methods are locked to `'pending'` on creation; bound `paymentOrders` dynamically to `siteSettings/global` pricing, `allowNewOrders`, and active `promoCode`; and strictly matched `fundedAccounts.create` against its paired `paymentOrder` (`userId`, `accountId`, `program`, `accountSize`), initial balance/stage, and firm risk parameters.
3. **Global Transaction Reference (TrxID / TXID) Replay**:
   - **Risk**: Duplicate reference checks only checked the signed-in user's own order history, allowing a second user account to reuse an existing `TrxID` or public `0x...` BEP20 hash.
   - **Fix**: Introduced a dedicated `/usedPaymentRefs/{REF}` global lock collection written atomically inside the checkout batch (Admin-readable only so other traders' references stay private), blocking any cross-account TrxID/TXID reuse at database level.
4. **Trading on Unverified Deposits, Stage Skipping & Balance Manipulation**:
   - **Risk**: Pending/refunded orders were only gated in UI state; traders could log trades on unverified orders, jump from `Phase 1` directly to `Funded` on 2-Step challenges, or alter funded balances via a client payout deduction rule.
   - **Fix**: Required verified payment status on all non-trial trade logs and account updates, removed trader-side funded balance deduction (`Admin`-only on payout settlement), capped per-trade profit steps, gated `Target Met` on target balance + minimum trading days, blocked `Phase 2` stage skipping, synced `TraderPortal` stage transitions with live CMS rules, and enforced `payoutsEnabled`, `kycStatus`, and available profit-split bounds on `payoutRequests.create`.
5. **Supply-Chain & Static Analysis Checks**:
   - Ran static XSS/eval sink scan across frontend and server sources (`0` findings), `npx eslint firestore.rules` (`0` errors), and `bun audit` (`6` transitive-only advisories in build/gRPC sub-dependencies; no direct runtime flaws exposed in browser bundles).

## PoC Verification

All checks ran against the rebuilt application and live server on port `3000` after deploying the updated Firestore rules:

- **Security Headers & App Boot (`GET /`)**: Returned `HTTP 200` with `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-DNS-Prefetch-Control: off`, and no `X-Powered-By` header.
- **Admin Audit Access Control (`POST /api/ai/supervise-desk`)**: Unauthenticated call returned `HTTP 401`; forged Bearer token returned `HTTP 401`.
- **Deposit Verification Auth & Integrity (`POST /api/ai/verify-deposit`)**: Unauthenticated call returned `HTTP 401`; forged Bearer token returned `HTTP 401`.
- **Support AI Auth Gate (`POST /api/ai/support-reply`)**: Unauthenticated call returned `HTTP 401`.
- **Input Validation (`POST /api/ai/trader-advisor`)**: Malformed short prompt returned `HTTP 400`.
- **Firestore Rules Compilation & Deployment**: `npx eslint firestore.rules` passed with zero issues and `DeployRules` succeeded cleanly.
