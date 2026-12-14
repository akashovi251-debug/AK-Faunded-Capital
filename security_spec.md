# Security Specification — Akash Funded

## 1. Data Invariants
- Every `fundedAccount`, `paymentOrder`, `payoutRequest`, `supportTicket`, and `userPrivateKyc` document belongs to an authenticated, email-verified user (`userId == request.auth.uid`).
- A one-time Free `$10,000` Demo Trial account (`program == 'free-trial'`) can ONLY be created atomically alongside `/freeTrialClaims/{uid}` if `/freeTrialClaims/{uid}` did not previously exist—mathematically enforcing one free trial per user.
- A paid `fundedAccount` and its `paymentOrder` can ONLY be created atomically together in the same batch.
- A `payoutRequest` can ONLY be created against an active (non-breached) `Funded` stage account owned by `request.auth.uid`, and can only be settled/rejected by Admin.
- A `supportTicket` starts with `status == 'Open'` and `adminReply == ''`; only Admin can reply and resolve tickets.
- Once a `fundedAccount` reaches `status == 'Breached'` (with `breachReason` and `lockedAt`), terminal state locking prevents further client updates, new trades (`trades` subcollection `create`), or payout requests unless unlocked/reset by Admin.
- Stage advancement cannot inflate balance or run on already-funded or free-trial accounts; trading-day count can only increment by at most 1 per trade execution.
