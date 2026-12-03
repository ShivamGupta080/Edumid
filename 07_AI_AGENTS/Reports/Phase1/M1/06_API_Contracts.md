# EDUMID — M1 API CONTRACTS

> M1 implementation specification · 21 Nov 2026 · **Planning only — no code.**
> Source: PRS §20 (web API design, proposed), §20.1 (conventions), §20.2 (endpoint groups), §5.6.

## 1. Conventions (PRS §20.1)
| Topic | Rule |
| --- | --- |
| Base path | /api/v1 for new web endpoints |
| Auth | Bearer access token; role + tenant from verified token and server relationships |
| Authorisation | Every handler checks permission key, tenant scope, assignment scope before touching data; unauthorised collections return empty, never another tenant's rows |
| Pagination | page + page_size or cursor; default 50, max 200; large lists never in one response |
| Idempotency | Idempotency-Key header on imports, order creation, photo upload, reprint creation, payments, status transitions; replays return first result |
| Errors | JSON: code, message, field errors, request ID; no DB details exposed |
| Concurrency | Optimistic locking with a version field on orders, quotes, templates |
| Long jobs | 202 + job ID; poll or push on completion |
| Files | Pre-signed upload URLs; downloads via short-lived signed URLs, each audited |

## 2. Endpoint groups (PRS §20.2 — proposed design; names may change, rules preserved)

| Group | Endpoints | Key rules |
| --- | --- | --- |
| Auth | /auth/signup/vendor, /auth/signup/school, /auth/verify-otp, /auth/verify-email, /auth/login, /auth/refresh, /auth/logout, /auth/mfa/*, /auth/password/forgot, /auth/reset-password | OTP+email before activation (BR-021); role from server; **pending accounts get a restricted token** (MR-3) — no full session until approved + role assigned; Super Admin email/OTP verify every sign-in + MFA (BR-027) |
| Tenancy | /vendors, /vendors/:id/approve, /clients, /clients/:id/transfer, /roles, /roles/:id/perms | Server-side scope; approval chain |
| Students | /students, /students/:id, /students/import, /students/:id/soft-delete, /students/:id/perm-delete, /students/:id/lock | Soft-delete erases photo; perm-delete Super Admin only |
| Photos | /photos/upload, /photos/match, /photos/:id/review, /photos/batch | 1:1 output; Needs Review gate |
| Proofs | /proofs, /proofs/:id/send, /proofs/:id/review, /proofs/:id/approve | Fresh approval per version (C36) |
| Orders | /quotes, /quotes/:id/accept, /orders, /orders/:id/confirm, /orders/:id/release | Accept locks pricing (C18); release gates on payment (C82) |
| Production | /production/release, /production/:id/start, /production/:id/stage, /qc/:id/disposition | PM-only start (C13) |
| Delivery | /dispatch/ready, /dispatch/courier, /delivery/:id/ack, /distribution/:id/ack | Multi-level ack (C26) |
| Finance | /invoices, /payments/offline, /payments/online/initiate, /webhooks/razorpay, /refunds, /wallet, /wallet/topups, /ledger | Server-verified webhooks, idempotent (C87) |
| Service | /complaints, /tasks, /notifications, /attendance | SLA, 14 notification categories |
| Public | /catalogue, /checkout, /orders/public, /designer | Public → internal handoff (C67) |
| Mobile | /mobile/sync, /mobile/offline, /student-id/verify | HMAC token, rate-limited (§15.4) |

## 3. Cross-cutting (every group)
- **Authz before data**: permission key + tenant scope + assignment scope (doc 03, 04).
- **Empty-not-leak**: foreign tenant IDs return empty lists (PRS §8.2 Tenancy).
- **Audit**: sensitive actions write audit_events (doc 05).
- **Rate limiting**: public endpoints (QR verify, login, OTP).

## 4. Non-finality
API contract proposal. Names may change during design; rules are preserved (PRS §20 is a proposed
engineering design). No code is written by this document.
