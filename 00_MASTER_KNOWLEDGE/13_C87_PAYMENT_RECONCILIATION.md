# EDUMID — C87 PAYMENT RECONCILIATION RULES & ACCEPTANCE TESTS

> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS).
> Amendment · 21 Nov 2026 · Reference: C87, C49, §14.11, §5.5, §8.2 (Payments), §20.1 (Idempotency).
> This makes C87 explicit. No new requirement is invented; these rules restate and elaborate the approved
> decision so the finance module can be built and tested to it.

## 1. Payment state machine (C87)

| State | Entered from | Allowed transitions | Notes |
| --- | --- | --- | --- |
| Initiated | Gateway intent created | → Pending, → Failed, → Cancelled | Recorded when the payment is created on the gateway |
| Pending | Initiated (awaiting confirmation) | → Successful, → Failed | Reconciled periodically |
| Successful | **Only** a server-verified gateway confirmation | → Refunded, → Reversal | Never set from the browser redirect |
| Failed | Pending / Initiated | → (terminal for that attempt) | Stays unpaid; order not confirmed |
| Cancelled | Initiated | → (terminal) | User/authorised cancellation before production |
| Refunded / Reversed | Successful | → (terminal) | Tracked separately from the original payment |

## 2. Explicit reconciliation rules (C87)

### 2.1 Server-side verification (mandatory)
- A payment is marked **Successful only after** the server verifies the gateway confirmation
  server-side (signature + amount + currency + order reference). The browser success redirect
  is **never** proof of payment (BR-090).
- If verification fails, the payment stays **Pending** and the discrepancy is flagged.

### 2.2 Idempotency (no double credit)
- Every webhook event is idempotent. The same gateway event ID must not credit money twice
  (BR-091). `payments.gateway_event_id` is unique; a duplicate event returns the first result
  and creates no second record (PRS §20.1 Idempotency, §17 data model).
- `Idempotency-Key` header required on payments and status transitions; replays return the first result.

### 2.3 Failure and abandonment
- Failed payments **never** confirm an order (C49).
- Abandoned/expired payments stay unpaid; no order confirmation.
- A retry creates a new payment attempt, not a duplicate of the failed one.

### 2.4 Duplicate payments
- Duplicate payments are **recorded separately** and **flagged for reconciliation** (C49) — they
  never silently credit twice.

### 2.5 Periodic reconciliation (C87)
- Pending payments are reconciled **periodically** (scheduled job). A payment that the gateway
  reports Successful but is still Pending in EdumID is upgraded only after server re-verification.
- A payment EdumID marked Successful but the gateway shows Failed → discrepancy; flagged, not
  silently reverted.

### 2.6 Discrepancy alerting
- Discrepancies alert **authorised Accountants and Super Admins** (C87) with a reconciliation
  report. No automatic write-back of an unresolved discrepancy.

### 2.7 Refunds and reversals
- Refunds and reversals are tracked **separately** from the original payment (C87) with their own
  status; a refunded payment is not re-used as an advance/balance.
- Refund approval follows C70 (authorised financial approval).

### 2.8 Ledger and audit
- Every gateway event, adjustment, refund and reversal is **audited** (C87, C49).
- Separate ledgers for customer payments, vendor collections, Sub Vendor payables, platform
  fees, commissions, refunds and wallets (§5.5).

### 2.9 Production/dispatch gates (C82)
- Production is gated on the **verified advance**; dispatch on the **verified balance**
  (C82). Only server-verified payments count. Audited exceptions.

## 3. Acceptance tests (from §8.2 Payments + C87)

| Test | Expected | Source |
| --- | --- | --- |
| Never Successful without server verification | A browser redirect alone leaves the payment Pending | §8.2, BR-090 |
| Duplicate callback ignored | A repeated webhook event credits money once | §8.2, BR-091 |
| Wrong signature rejected | Tampered webhook fails verification; no credit; flagged | C87 |
| Amount/currency mismatch | Payment stays Pending; discrepancy flagged | C87, §14.11 |
| Duplicate payment flagged | Second identical payment recorded separately, flagged | C49 |
| Failed payment no order confirm | Failed/abandoned payments leave the order unconfirmed | C49 |
| Pending reconciliation | Scheduled job resolves gateway-vs-EdumID mismatch after re-verify | C87 |
| Discrepancy alert | Discrepancy alerts authorised Accountants + Super Admins | C87 |
| Refund tracked separately | Refund/reversal does not re-use the original payment | C87 |
| Idempotency key | Replay returns first result; no second record | §20.1 |
| 50/50 gates | No production without verified advance; no dispatch without verified balance | C82 |
| Audit trail | Every gateway event/adjustment/refund audited | C87 |

## 4. Verification
These rules restate approved decision C87/C49 and PRS §14.11/§5.5/§8.2/§20.1. No new requirement
invented; no approved decision modified. Changes go through PRS change control (§26).
