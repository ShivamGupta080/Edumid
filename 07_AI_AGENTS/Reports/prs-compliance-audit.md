# EdumID PRS Compliance Audit — Backend (primary) + web/mobile notes

**Audit type:** READ-ONLY gap analysis. No code was modified.
**Audit target:** `D:/EDUMID/03_SOURCE_CODE/backend` (NestJS) + `04_DATABASE/migrations`; web (Next.js) and mobile (Flutter) skimmed.
**PRS source of truth:** `D:/EDUMID/00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (§1–§26, C1–C90), `04_BUSINESS_RULES.md`, `05_USER_ROLES_PERMISSIONS.md`, `06_WORKFLOWS.md`, `12_OPEN_QUESTIONS.md`.
**Date:** 27 Nov 2026

Status legend: **COMPLIANT** · **PARTIAL** (present but incomplete) · **MISSING** (not built) · **CONTRADICTS** (code does the opposite of an approved decision).
Severity: **Blocking** (breaks an approved decision / security/tenancy) · **Important** · **Minor**.

---

## Area 1 — Identity & tenancy

| # | PRS ref | Requirement | Code today (file + behaviour) | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 1.1 | §13.1, C2, C41, BR-020 | Vendor sign-up creates a **Pending** account, no active role, restricted access | `auth.service.ts signUpVendor()` inserts user `status='pending'`, creates `vendor_applications` row, `issueRestrictedToken()` (scope=restricted); `auth.guard.ts` rejects `scope==='restricted'`/`account_status==='pending'` on data routes | COMPLIANT | — | None |
| 1.2 | §2.3, §13.4, BR-014 | Role resolved **server-side**, never from a client role selector | `resolveRoleKey()` reads `user_roles`→`roles`; `VendorSignUpDto` has no `role` field and `main.ts` ValidationPipe uses `whitelist+forbidNonWhitelisted`; web `signup/page.tsx` "never sends a role" | COMPLIANT | — | None |
| 1.3 | §19.1, BR-024/025/026, C52 | Validate optional vendor code (exists / active / may host Sub Vendors); **unknown/inactive → error, never fall back**; blank → Default Vendor; Super-Admin-only Default Vendor change | `signUpVendor()` accepts **no vendor_code field at all**; it unconditionally attaches the applicant to `vendors WHERE is_default`. No code lookup, no error path, no "may host sub-vendors" check, no Default-Vendor management endpoint | **MISSING** | **Blocking** | Add `vendor_code?` to `VendorSignUpDto`; validate on server (error on unknown/inactive, Default-Vendor routing only when blank) and add Super-Admin Default-Vendor config |
| 1.4 | §13.1, §19.2, BR-020 | **School Admin** sign-up path → pending Client under the Default Vendor, unique normalised school code | `SchoolSignUpDto` exists in `dto/signup.dto.ts` but **no controller route/service uses it** (`grep signup/school` = 0 hits). `clients.controller.ts` is GET-only — no client/project creation anywhere | **MISSING** | **Blocking** | Implement `POST /auth/signup/school` + client/project creation; the whole commercial flow is blocked without it |
| 1.5 | BR-021, BR-030, §13.2 | Mobile OTP **and** email verification both required; OTP expires, single-use, retry/resend limits | `verifyPhoneOtp()` (single-use `consumed_at`, 10-min expiry, 5-attempt lock) + `verifyEmail()` (24-h token, single-use); `login()` refuses `!email_verified \|\| !phone_verified` | COMPLIANT (email token lacks an attempt counter — Minor) | Minor | Add attempts/resend counters to email verification |
| 1.6 | C60, BR-027, §13.5 | **MFA mandatory** for Super Admin / Main Vendor / Vendor Admin; verify on sign-in | `mfa.config.ts` defines mandatory set; `auth-mfa.controller.ts` has enroll/confirm/verify; **but `login()` never calls `isMfaMandatoryRole()` and never requires a TOTP/OTP code** — any mandatory-role user gets a full token with password alone (`grep isMfaMandatoryRole` = definition + comment only, no call site) | **CONTRADICTS** | **Blocking** | In `login()`, after password check, if `isMfaMandatoryRole(roleKey)` require an enrolled+verified second factor before issuing tokens (or issue a short-lived "mfa_pending" token) |
| 1.7 | §21, §14.15 | Password policy: min 8 with upper/lower/digit/symbol, configurable, never logged/returned | Only `@MinLength(10)` on signup/reset DTOs; no complexity classes, no configurability, no breach check | PARTIAL | Important | Enforce a configurable complexity policy in signup/change/reset |
| 1.8 | §13.5, §20.2 | Forgot-password with OTP **end-to-end** for vendors, vendor staff, Principals | `ForgotPasswordDto`/`ResetPasswordDto` defined in `login.dto.ts` but **no `/auth/forgot-password` or `/auth/reset-password` route or service method exists** | **MISSING** | **Blocking** | Build the OTP request + reset endpoints (PRS §23#2) |
| 1.9 | C61, §13.5 | 15-min access token; rotating refresh; **365-day persistent login for Principal/Teacher/School Staff only** | Access = `session.accessTtlSeconds` (default 900s ✓). Refresh rotation implemented (`refresh()` revokes old + issues new, prefix-indexed, reuse rejected ✓). **Refresh TTL defaults to 1209600s = 14 days**, and `schoolPersistentLoginDays()` (365) is **never called** — `LoginDto.persistentLogin` is accepted but ignored | PARTIAL | Important | Use `schoolPersistentLoginDays()` to set session expiry for school-side roles when `persistentLogin` is true; align vendor refresh TTL to an owner-approved value |
| 1.10 | §13.5, §8.2 | Account **lockout / rate limiting** on login and OTP | `login()` has no throttle, no failed-attempt counter, no lockout (only OTP has a 5-attempt cap). No `@nestjs/throttler` | **MISSING** | **Blocking** | Add per-identity + per-IP rate limiting and progressive lockout on password and OTP failures |
| 1.11 | C61, C65, C66, §13.5 | Revocation on password change / suspension / role change; **re-check authorisation on every request** | `revokeAllSessions()` exists and `changePassword()` calls it; `login()`/`refresh()` reject `status!=='active'`. **But the access token is never re-checked against DB user status** — `auth.guard.ts` trusts the JWT for its full 15-min life, so a suspended/deactivated user keeps working until refresh. No suspend/deactivate endpoints exist | PARTIAL | Important | Add a per-request user-status/role re-check (cached) in `AuthGuard` and implement suspend/deactivate flows (C62–C66) |
| 1.12 | §13.3, BR-023 | Vendor code generated `mID1008`, incrementing, never reused | No vendor-code generation anywhere (`grep vendor_code` in `src/` returns only a comment in `orders.service.ts`) | **MISSING** | Important | Generate codes at approval time (§19.1) |
| 1.13 | C2, C41, §9 | Two-stage vendor approval: **linked Main Vendor approves → Super Admin assigns final role**; Super Admin can override | `approvals.controller.ts` is `@RequireScope('platform')` = **Super-Admin-only, single step**; `approvals.service.approve()` copies `final_role = requested_role` and activates the account in one action. There is **no Main-Vendor approval step and no `linked_vendor_id`** on `vendor_applications`, and `requested_role` is hardcoded to `'vendor_admin'` at signup | **CONTRADICTS** | **Blocking** | Add linked-Main-Vendor review + Super-Admin role assignment/override as two audited steps; store `linked_vendor_id` and `final_role` set explicitly by Super Admin |
| 1.14 | §9 (audit row) | `approvals` endpoints gated to a distinct super_admin permission, not a generic scope | Uses `@RequireScope('platform')` (any `super_admin` role) — works only because `super_admin` is the sole role that can reach it; there is no distinct permission key (see 2.2) | PARTIAL | Important | Gate with an explicit permission key once permission seeding exists |

## Area 2 — Authorization & tenancy scoping

| # | PRS ref | Requirement | Code today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 2.1 | BR-014, §2.3, C59 | Authorisation checked **on the server for every request**; role/tenant from verified token, never headers | Global guard chain `AuthGuard → PermissionsGuard → ScopeGuard` (`guards.module.ts` APP_GUARD). `AuthGuard` verifies the JWT and reads role/vendor/client from the **verified token**; `x-client-id` treated as a hint only in `sync.controller.ts` | COMPLIANT (design) | — | None |
| 2.2 | §9, BR-006, BR-012, §14.15 | Permission matrix enforced; a module grant ≠ create/edit/delete/approve; Admin can't grant beyond own | **`permissions` and `role_permissions` tables are never seeded** (`grep "INSERT INTO (permissions\|role_permissions)"` = 0). `PermissionsGuard` returns true only for `role.key==='super_admin'`; for every other role the permission SELECT returns 0 rows → deny. **Effectively only super_admin is authorised for anything.** Only 2 routes even declare `@RequirePermission` (audit write/list) | **CONTRADICTS** | **Blocking** | Seed the §9 permission catalogue + role→permission bundles in a migration; add `@RequirePermission` to every sensitive handler |
| 2.3 | §9, C13, BR-083 | **Only the Production Manager** starts printing | `orders.controller.ts start-printing` and `orders.service.startPrinting()` check **only `user.vendor`** — any vendor-scope role (main_vendor, vendor_admin, sub_vendor) can start printing. `production_manager` role exists in the seed but is never checked | **CONTRADICTS** | **Blocking** | Gate print-start (and stage updates) to `production_manager` with an active `pm_assignments` row |
| 2.4 | §9, C31, BR-076 | QC only by Production Manager or authorised QC Inspector | `orders.service.recordQc()` gated on `user.vendor` only — any vendor role can record QC; clients/sub-vendors not distinguished | **CONTRADICTS** | **Blocking** | Restrict QC to PM / QC Inspector |
| 2.5 | §9, C46 | Only an authorised Production Manager marks **Ready for Dispatch**; dispatch staff record courier/tracking; partial dispatch tracked | No dispatch/ready-for-dispatch endpoint or `deliveries` table exists at all | **MISSING** | **Blocking** | Build dispatch + delivery (C26/C46) |
| 2.6 | §9, C36 | **Principal** (or Principal delegate) approves proofs; Teachers review own class only | `templates.controller.ts review` and `templates.service.reviewProof()` require **vendor scope**; school roles (principal/teacher) have **no proof-review endpoint and no client-scope routes**. Default approver cannot approve | **CONTRADICTS** | **Blocking** | Add client-scope proof review for Principal/delegate; keep vendor proof-send separate |
| 2.7 | §9, C18 | **Authorised school representative** accepts/rejects a quote (locks pricing) | `orders.controller.ts quotes/:id/accept` + `orders.service.acceptQuote()` require **`user.vendor`** — the school cannot accept its own quote; vendor accepts its own quote (self-dealing) | **CONTRADICTS** | **Blocking** | Move quote acceptance to a client/school-scope route |
| 2.8 | C53, BR-002/004/005/007 | Main Vendor **view-only** over Sub-Vendor clients/projects; needs Super-Admin approval to edit; Sub Vendor never sees parent/sibling | All vendor queries filter `owner_vendor_id = vendor OR servicing_vendor_id = vendor`, so a Main Vendor gets **full read+write** on Sub-Vendor rows it services — no view-only distinction, no edit-approval. Main Vendor cannot create a client (no endpoint) | PARTIAL | Important | Distinguish owning vs servicing in queries and downgrade servicing access to view-only (C11/C53) |
| 2.9 | §2.3, C59 | Row-level isolation as second line for **all** tenant tables | RLS enabled + policies **only on `clients` and `users`** (migration 0001). `students`, `photo_assets`, `invoices`, `payments`, `print_orders`, `templates`, `proofs`, `wallets` have RLS GUCs set by `ScopeGuard` but **no policies** → app-layer filter is the only barrier | PARTIAL | Important | Add RLS policies (or at minimum enable RLS) for every tenant-owned table |
| 2.10 | §9 | Platform routes restricted to Super Admin | `audit.controller.ts` list uses `@RequireScope('platform')` + `@RequirePermission`; `ScopeGuard` denies non-`super_admin` | COMPLIANT | — | None (add explicit permission key) |

## Area 3 — State machines

| # | PRS ref | Requirement | Code today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 3.1 | §2.3, §5.2 | **Separate** state machines for Project, Quote, Print Order, Production Job, Student — never one shared field | `quotes.status` (draft/sent/accepted/…), `print_orders.status`, `production_jobs.status`, `proofs.status` are **separate columns/tables** ✓. **No `projects` state machine** (no status transitions), **no student state machine** (`students.status` = active/graduated/left, not the Incomplete→Verified→Locked model), no Verify & Lock | PARTIAL | Important | Add Project + Student state machines and the Verify & Lock gate (C7) |
| 3.2 | C18, C10, §12 | Print Order lifecycle Draft→Awaiting Confirmation→**Confirmed**→In Production→Partially Dispatched/Dispatched→Delivered→Closed (+ Cancelled/On Hold) | `confirmPrintOrder()` inserts directly at `status='confirmed'` (skips Draft/Awaiting Confirmation); `releaseProduction()` sets **`status='released'`** — a state **not in C10**. No Awaiting Confirmation, Partially Dispatched, Dispatched, Delivered, Closed, Cancelled, On Hold | PARTIAL | Important | Implement the full C10 transition set with guarded transitions; replace the invented `released` status |
| 3.3 | C18, §12, §14.7 | Quote acceptance **never** creates/releases a Print Order; PO confirmed as a **separate** audited step | `acceptQuote()` only updates the quote (audited `quote.accepted`); `confirmPrintOrder()` is a separate endpoint requiring an `accepted` quote (audited `print_order.confirmed`) | COMPLIANT | — | None |
| 3.4 | C13, C18, C69, C82 | Production **release gated on payment eligibility** (default 50 % verified advance) | `releaseProduction()` checks only `po.status==='confirmed'` — **no payment/invoice/advance check at all** | **MISSING** | **Blocking** | Verify a successful advance payment (or audited exception) before release |
| 3.5 | C13 | Four distinct audited actions: quote-accept, PO-confirm, production-release, print-start | All four exist as separate endpoints, each writes `audit_events` (`quote.accepted`, `print_order.confirmed`, `production.released`, `production.print_started`) | COMPLIANT | — | None |
| 3.6 | C10, C45, BR-078 | Production stages tracked separately with **assigned operator**, start/end, qty, wastage, remarks; unassigned operators blocked | `production_stage_events` table exists; `startPrinting()` writes a `printing/started` row with `operator_id`. No stage assignment model, no lamination/cutting/assembly/packing endpoints, no operator-authorisation check, no wastage/remarks capture | PARTIAL | Important | Implement stage assignment + operator-scoped stage updates (C45) |
| 3.7 | C31, BR-077 | QC disposition ∈ **Rework / Reprint / Scrap / Hold**, with failure code, affected qty, evidence, responsible stage; failed qty never completed/dispatched | `recordQc()` accepts `disposition` ∈ **`reprint\|accept\|scrap`** — `accept` is not an approved disposition and **`hold` is missing**; `failure_code`, `failed_qty`, `evidence` all optional; no batch split, no linked Reprint Sub-Batch, no block on dispatching failed qty | **CONTRADICTS** | **Blocking** | Use the four approved dispositions, require failure code + qty + evidence, and block dispatch of failed quantities |
| 3.8 | C25, §14.9, BR-081 | Reprint chain (Student→Teacher→Principal; Teacher→Principal), billable qty added, student count unchanged, reason/requester/approver recorded | **No reprint or correction module at all** (`grep reprint\|correction` in `src/` = 0) | **MISSING** | **Blocking** | Build reprints + corrections per C25/C38/C57 |
| 3.9 | C26, C46, BR-079/080 | Multi-level delivery ack (PM dispatch → vendor status → Principal receipt → Teacher distribution); Delivered only after Dispatched; order closes when all qty accounted for | **Not implemented** (no deliveries/dispatch endpoints, no ack) | **MISSING** | **Blocking** | Build C26 delivery acknowledgement and order closure |
| 3.10 | BR-073, §14.5 | Approved template versions **immutable**; material change = new version + fresh approval; older-version approval refused | `approveVersion()` refuses re-approval of an approved version (IMMUTABLE) ✓; new version creation endpoint exists via `createTemplate` only (no `/templates/:id/versions`) — no way to cut v2, and no "newer version exists" refusal | PARTIAL | Important | Add version-create endpoint + newer-version guard |

## Area 4 — Student data & photos

| # | PRS ref | Requirement | Code today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 4.1 | C6, C40, C33, BR-042/043 | Soft delete keeps data/history but **permanently erases photo + all derivatives/thumbnails/AI outputs**; never returns via restore/sync | `students.service.softDelete()` does **only** `UPDATE students SET deleted_at=now()` — the `photo_asset_id` and the `photo_assets` row + files on disk under `uploads/` are left intact and the student is still matched by `bulkMatch`/`buildCard` queries that filter `deleted_at IS NULL` | **CONTRADICTS** | **Blocking** | Erase photo + derivatives + storage refs in the same transaction and log the erasure (C40) |
| 4.2 | C6 | **Permanent delete = Super Admin only**, platform-wide, audited | No permanent-delete endpoint; no role check that would allow it | **MISSING** | Important | Add Super-Admin-only permanent delete (audited) |
| 4.3 | C24, BR-041, §21 | **Admission Number protected from Teacher editing**; unique per school | `UpdateStudentDto` accepts arbitrary keys and `update()` builds dynamic SQL from them; `admission_no` is **not** in the DTO but the dynamic builder would skip it — however there is **no role check at all**, so a vendor/teacher token can mutate any allowed field. Uniqueness enforced by `uq_students_admission_client` ✓ | PARTIAL | **Blocking** | Add an explicit field allow-list, forbid `admission_no`, and add role checks |
| 4.4 | C24, C28, §14.3, §25 | **Teacher class-scoping** (assigned classes only; unassigned → empty roster); server-side field projections by role | Backend has **no teacher/principal/student routes at all** — every data route is vendor-scoped. Teacher assignment tables (`teacher_assignments`) do not exist. Roster is vendor-wide, not class-scoped | **MISSING** | **Blocking** | Add teacher-assignment model + class-scoped, role-projected student endpoints |
| 4.5 | C3, BR-067, §14.4 | All processed photos are **1:1 square** | No crop/resize anywhere; `photos.service.register()` base64 path stores the raw buffer and marks `ai_status='processed'`; default card design uses a **240×300 (4:5) photo box** (`cards.service.ts DEFAULT_DESIGN.photo`) | **CONTRADICTS** | Important | Enforce 1:1 output and a square photo box |
| 4.6 | C20, C29, §12, BR-065 | AI processed via **queue** (BullMQ); **never applied before approval**; review decision stored with **actor + time** | No BullMQ/queue and no real AI. Base64 upload writes `ai_status='processed', review_status='approved'` **directly — bypassing review**. `setReview()` records the decision but **not actor or time**, and `PATCH /photos/:id/ai-status` lets any vendor set AI state by hand | **CONTRADICTS** | **Blocking** | Route every photo through the review gate; persist reviewer + timestamp; restrict AI-status transitions to the worker |
| 4.7 | C29, §8.2, BR-061 | No-face / multi-face / poor crop / ambiguous key → **Needs Review**; a key matching two students is applied to **neither** | No face detection exists so nothing is routed to Needs Review. `bulkMatch()` matches `match_key = admission_no` and assigns to **every** student with that admission number (`photo_asset_id IS NULL`), with no ambiguity (2-match) guard | PARTIAL | Important | Add ambiguity detection ("applied to neither + flag") and real Needs-Review triggers |
| 4.8 | C33, BR-062, §14.4 | Originals never altered; separate storage; reviewed decisions saved with actor/time | `original_url` never overwritten (base64 path sets `processed_url = original_url`) ✓ for the register path; files land in local `uploads/` (not private S3/Spaces, no signed URLs). Review actor/time not stored (see 4.6) | PARTIAL | Important | Move to private object storage with signed URLs; persist review actor/time |
| 4.5b | C7, §14.3 | Five-stage edit locking (collection → Verify & Lock → proof change-request → order lock → production lock) | Only a soft-delete flag and `verified_at` column exist; no lock states, no change-request flow, nothing prevents editing after production starts | **MISSING** | Important | Implement staged locking (C7) |

## Area 5 — Design, templates & proofs

| # | PRS ref | Requirement | Code today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 5.1 | §2.3, BR-073 | Approved template versions immutable; versioning, not overwrite | `template_versions` table + `approveVersion()` immutability guard | COMPLIANT (core) | — | Add version-create + newer-version guard (3.10) |
| 5.2 | C36 | Proof approval records **approver, role, time and proof version** | `proof_reviews` stores `reviewer_id, decision, tags, remarks` — **no reviewer role, no proof version**, no timestamp column beyond the default `created_at` | PARTIAL | Important | Record role + proof version + explicit timestamp on every review |
| 5.3 | C36, BR-084 | Every **revised proof needs fresh approval**; approving an older version refused | `reviewProof()` updates `proofs.status` but nothing tracks version linkage or refuses stale-version approval; no Proof-Rework state machine | **MISSING** | Important | Tie reviews to a proof version and require fresh approval per version |
| 5.4 | BR-070, §14.6 | Rejecting a proof needs **≥1 tag and non-empty remarks** | `reviewProof()` accepts `changes_requested` with **empty tags and no remarks** (both optional) | PARTIAL | Important | Require tags + remarks for `changes_requested` |
| 5.5 | C36, §14.6 | Principal = default approver with delegation; **Bypass Client Approval** recorded with user/time/justification | No delegation model, no bypass endpoint/justification record | **MISSING** | Important | Add delegation + audited bypass |
| 5.6 | §14.5 | One shared Fabric.js designer for public + internal; card layouts configured by vendor/sub-vendor/super-admin, Principal only selects template + reviews proofs | Backend exposes template create/list/approve + card render (vendor-scoped). Web has `design-studio/page.tsx`. No role-based tool differentiation server-side | PARTIAL | Minor | Acceptable for Phase 1; add role-based capability gating |

## Area 6 — Finance

| # | PRS ref | Requirement | Code today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 6.1 | C8, C85, §12 | Invoices **never overwritten / never issued twice**; keep history + links to orders/payments/deliveries | `issueInvoice()` inserts a new immutable row with a sequence number (`invoice_no_seq`, 0006) ✓; no invoice-update endpoint ✓. **No linkage to print_orders/deliveries**, no `credit_note` issuance path | PARTIAL | Important | Link invoices to orders/deliveries; implement credit notes |
| 6.2 | C86 | A legally due tax invoice is **never delayed until delivery acknowledgement** | No delivery-ack concept and no tax-invoice timing logic; GST amounts recorded but not filed (comment in `finance.service.ts`) | PARTIAL | Important | Implement C8/C86 triggers once GST design is validated (OQ-05) |
| 6.3 | C87, BR-090, §12, §19.13 | Payment marked **Successful only after server-verified gateway confirmation**; never from the browser; verify signature, amount & currency | `finance.controller.ts confirm-payment` is a **vendor-callable** endpoint that takes `gateway_ref` + `amount` from the request body and writes `status='successful'` **with no signature verification, no gateway API call, and no Razorpay webhook anywhere** (`grep webhook\|razorpay` in `src/` = 0). Any vendor can mark any invoice paid | **CONTRADICTS** | **Blocking** | Remove the trust-based confirm endpoint; implement a signature-verified, idempotent Razorpay webhook that is the only path to `successful` |
| 6.4 | C87, BR-091, §19.13 | **Duplicate callbacks ignored**; out-of-order events queued | `confirmPayment()` returns early on an existing `gateway_ref` (`duplicate:true`) ✓; `payments.gateway_ref UNIQUE` ✓. Dedupe check is not atomic (TOCTOU under concurrent callbacks) | PARTIAL | Blocking-adjacent (Important) | Make dedupe atomic (`ON CONFLICT DO NOTHING` on `gateway_ref`) inside the webhook |
| 6.5 | C69, C82, BR-092 | **Block production without verified advance; block dispatch without balance**; 50/50 default | No production/dispatch payment gate; no advance/balance computation | **MISSING** | **Blocking** | Gate release (3.4) and dispatch on verified payment |
| 6.6 | C76, BR-093 | Wallet/credit ledger; credit-limit breach blocks orders | `wallets` table exists; **no wallet service, endpoints, or credit-limit enforcement** | **MISSING** | Important | Implement wallet ledger + credit gating |
| 6.7 | C70, C71, C77–C80 | Refunds / credit notes / separate ledgers / settlement / commission | **None implemented** (no refunds, commissions, settlement, separate ledgers) | **MISSING** | Important | Phase-1 finance build-out (C70–C80) |
| 6.8 | C71/C72 | Sales-Person attribution at order creation; commission payable after delivery + verified payment | No `sales_person` column on orders, no commission table/logic | **MISSING** | Needs owner input | See needs-owner-decision (OQ-09) |

## Area 7 — Offline sync (mobile)

| # | PRS ref | Requirement | Code today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 7.1 | C43, C68, BR-066, §8.2 | Unique ID per offline record; **prevent duplicates on sync**; flag conflicts; **never silently overwrite server**; Pending/Syncing/Synced/Failed | `sync.controller.ts pushStudents` + `sync_receipts`: idempotency key returns the prior outcome (`duplicate:true`); admission conflict returns `status='Conflict'` and **does not overwrite**; client-generated UUID used as PK. Mobile `sync_service.dart` recovers stranded 'Syncing' via the key. Server returns Synced/Conflict/Failed (Pending/Syncing are client-side states) | COMPLIANT | — | None (photo offline sync not covered — Minor) |

## Area 8 — Audit

| # | PRS ref | Requirement | Code today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 8.1 | §2.3, §17, §5.6 | **Append-only** `audit_events`; history preserved; every sensitive change audited | `audit_events` with `REVOKE UPDATE,DELETE` + `audit_events_no_update`/`no_delete` triggers (0006) ✓. `orders.service.audit()` writes PO/quote/production transitions; `AuditService.write()` used by auth/approvals. **Many sensitive actions are not audited**: invoice issue, payment confirm, student create/update/**soft delete**, photo review, template approve, import | PARTIAL | Important | Route every state-changing handler through `AuditService` with before/after values, role and IP |
| 8.2 | §17 | Audit rows carry actor, role, action, entity, before, after, reason, ip | `audit_events` writes `actor_id, action, target, tenant, meta, request_id` — **no role, no before/after, no reason, no ip** | PARTIAL | Minor | Extend the audit payload to the §17 field list |
| 8.3 | §9 / C59 | Audit read restricted to platform | `audit.controller.ts` GET is `@RequireScope('platform')` | COMPLIANT | — | None |
| 8.4 | BR-006 | Manual audit-write endpoint must not let a caller forge events | `POST /audit` accepts an **arbitrary `action`/`target`** body (only gated by `report.view_scoped`, which is unenforceable — see 2.2); `actorId` is overwritten from the token ✓ | PARTIAL | Important | Restrict the manual endpoint to a fixed action vocabulary once permissions are seeded |

## Area 9 — Data model (§17) vs migrations

| # | PRS ref | Required entity / field | Migrations today | Status | Severity | Suggested fix |
|---|---|---|---|---|---|---|
| 9.1 | §17 | vendors: `vendor_code`, `type` main/sub, `parent_vendor_id`, `status`, `default` flag, `gstin` | 0001 has all except **`gstin`** | PARTIAL | Minor | Add `gstin` (C50) |
| 9.2 | §17, C53 | clients: `school_code`, `owner_vendor_id` **and `servicing_vendor_id`**, `status`, `locked_at` | Present (0001/0002) | COMPLIANT | — | None |
| 9.3 | §17, C2/C41 | **`vendor_applications` with linked Main Vendor, requested **and** final role, approval history** | 0001 has the table + `requested_role`/`final_role` but **no `linked_vendor_id` and no approval-history table** | PARTIAL | Blocking-related | Add `linked_vendor_id` + approval-history rows (feeds 1.13) |
| 9.4 | §17, C1 | **Primary Owner flag** on one platform user | `users.is_super_admin` | COMPLIANT | — | None |
| 9.5 | §17, C60 | MFA enrolment, **recovery codes**, trusted devices | `mfa_enrollments`, `trusted_devices` ✓; **no recovery codes** | PARTIAL | Important | Add recovery codes (C60) |
| 9.6 | §17, C61 | **Persistent-login flag and token-rotation records** | `sessions` has prefix/`revoked_at` but **no persistent-login flag / rotation chain**; the config value is unused (1.9) | PARTIAL | Important | Persist persistent-login + rotation chain |
| 9.7 | §17, C6/C33/C40 | Student soft-delete **reason/actor** + **photo-erasure log** | `students.deleted_at` only; **no reason/actor, no photo-erasure log** | **MISSING** | Blocking-related | Add on soft-delete (4.1) |
| 9.8 | §17 | `teacher_assignments`, `pm_assignments`, `client_transfer_requests` | **Absent** (only `classes` exists) | **MISSING** | **Blocking** | Add all three (C24/C47/C53) |
| 9.9 | §17 | `reprint_requests`, `correction_requests`, `deliveries` | **Absent** | **MISSING** | **Blocking** | Add (C25/C26/C7) |
| 9.10 | §17 | `complaints` (ticket_no, assignee, sla_due_at), `tasks`, `notifications`, `system_settings`, `public_orders` | **Absent** | **MISSING** | Important | Phase-1 service modules |
| 9.11 | §17 | `credit_notes`, `commissions`, financial periods + adjustment entries, separate ledgers, `sales_person` attribution | **Absent** (`wallets` only) | **MISSING** | Important | Finance build-out |
| 9.12 | §17 | `templates` + `template_versions` (immutable approved), `project_groups`, `proofs` + `proof_reviews`, `products`, `quotes`+`quote_items`, `print_orders`, `production_jobs`+`production_stage_events`, `qc_records`, `import_batches`, `form_settings`, `photo_assets`, `sync_receipts` | All present (0002–0004) | COMPLIANT | — | None |
| 9.13 | §17, C87 | `payments.gateway_event_id unique` for idempotent webhooks | `payments.gateway_ref UNIQUE` (equivalent dedupe key) | COMPLIANT | — | None |
| 9.14 | §17, C31/C38/C57 | `qc_records.disposition` + cost-liability; `reprint_requests` charge responsibility | `qc_records.disposition` present (wrong value set — 3.7); **no cost-liability / reprint charge fields** | PARTIAL | Important | Add liability + rate-source fields |

## Area 10 — §23 current-code gaps (24 items): closed vs still open in THIS codebase

| §23 # | Gap | State in backend today | Verdict |
|---|---|---|---|
| 1 | Web sign-up creates a student SchoolUser | `signup/vendor` creates a **pending** vendor applicant; role server-resolved | **Closed (vendor only)** — school sign-up still absent (1.4) |
| 2 | Forgot-password has no entry/reset | No routes/service | **Open** |
| 3 | Demo accounts give token-less sessions | No demo/token-less session path; all data routes require a verified Bearer token | **Closed** |
| 4 | No real Client login | No client creation/login path | **Open** |
| 5 | Legacy roles with no creation path | Role seed includes `school_admin`, `driver`, `parent`, `student`, `staff` with no creation path and no permissions | **Open** |
| 6 | PM has no vendor assignment | No `pm_assignments` model | **Open** |
| 7 | No Admin→PM→Vendor handoff | Not implemented | **Open** |
| 8 | No client proof review/approval | Proof review is vendor-only | **Open** |
| 9 | Photo review state not saved | `review_status` saved (actor/time missing) | **Partially closed** |
| 10 | No delivery-marking screen for PM | No dispatch/delivery backend | **Open** |
| 11 | Template print orders not tied to production | `print_orders` → `production_jobs` linked on release | **Closed** |
| 12 | Tasks/files/products use browser storage | Backend has none of tasks/products; import batches persisted | **Open** |
| 13 | No backend reports endpoint | None | **Open** |
| 14 | Role Management display-only | No role-builder endpoints; permission tables unseeded | **Open** |
| 15 | Settings browser-local | No settings endpoints/table | **Open** |
| 16 | Notifications for handoffs/QC/dispatch missing | No notification module | **Open** |
| 17 | Teacher camera mockup | Backend has no teacher capture route | **Open** |
| 18 | Staff maps through Teacher | No staff model/endpoints | **Open** |
| 19 | Student QR/PDF/share/vCard | Not implemented | **Open** |
| 20 | Unassigned Teacher sees whole school | No teacher route (moot here) | **Open (n/a backend)** |
| 21 | Teacher reprints not class-scoped | No reprints | **Open** |
| 22 | Principal attendance non-functional / hard delete / no Reject on proof | No attendance; no hard delete (✓); proof Reject exists (vendor-only) | **Partially closed** |
| 23 | Two Teacher correction screens | No corrections backend | **Open** |
| 24 | Mobile role-wise screens unverified | Flutter app present with role router (server role), sync service, dashboards | **Out of backend scope — see mobile note** |

**Net:** of 24, roughly **3 closed / 2 partially closed / 19 still open** in this backend.

## Area 11 — Web (Next.js) notes (skim)

| PRS ref | Requirement | Observation | Status | Severity |
|---|---|---|---|---|
| §13.1, BR-024/025 | Vendor sign-up accepts an optional vendor code | `web/src/app/signup/page.tsx` posts `form` with no `vendor_code` field (matches missing backend support) | MISSING | Important |
| §13.4, §2.3 | Role never chosen client-side | Signup "never sends a role"; login routes off the server-returned role | COMPLIANT | — |
| C36, §14.6 | Principal proof-approval UI | Web routes are approvals/clients/dashboard/design-studio/login/signup/verify; no Principal/school proof-review surface | MISSING | Important |

## Area 12 — Mobile (Flutter) notes (skim)

| PRS ref | Requirement | Observation | Status | Severity |
|---|---|---|---|---|
| C43, C68, BR-066 | Offline dedupe + conflict flag + never overwrite | `sync_service.dart` uses per-record idempotency keys, recovers stranded 'Syncing', surfaces conflicts | COMPLIANT | — |
| §13.4, §15.1 | App never decides role; routes on server role | `role_router.dart` routes purely on the server-resolved role string | COMPLIANT | — |
| C42 | Block rooted Android at login and during operation | No root/tamper detection found in the Dart/Kotlin sources | MISSING | Important |
| C73, §14.13 | Staff is a separate model from Teacher | `role_router.dart` maps vendor roles (incl. `production_manager`) onto the field-staff `RosterScreen` | PARTIAL | Minor |

---

## Cross-cutting observations

- **The permission system is structurally present but operationally inert.** `PermissionsGuard` is correct in shape, yet with no seeded `permissions`/`role_permissions` rows the only role that can do anything is `super_admin` (hard-coded bypass). Every other role is denied on any route that declares `@RequirePermission`, and almost no route declares one — so today the real access model is "vendor-scope yes/no" plus "super_admin bypass".
- **School-side roles (Principal, Teacher, Staff, Student) have no backend surface at all.** Every tenant route is vendor-scoped, so C24/C28/C36/C26/C25 cannot be satisfied until client-scope routes and `teacher_assignments` exist.
- **The commercial spine is incomplete at both ends:** no school/client/project creation (entry) and no dispatch/delivery/complaints (exit), so orders can be confirmed and released but never delivered or closed.
- **Payments are the highest single risk:** a vendor-callable "confirm-payment" endpoint marks invoices paid with no gateway verification — the exact anti-pattern C87/§12 forbid.

## Remediation order (recommended)

1. **Payments trust boundary (6.3/6.4)** — remove the vendor-callable confirm; add a verified, idempotent webhook. (C87 — Blocking)
2. **Permission seeding + route gating (2.2, 2.3, 2.4, 2.6, 2.7)** — seed §9 catalogue and gate print-start/QC to Production Manager, quote-accept to the school, proof-approve to the Principal. (Blocking)
3. **MFA enforcement at login (1.6) + login rate-limit/lockout (1.10) + per-request status re-check (1.11)**. (Blocking)
4. **Vendor-code validation (1.3) + two-stage vendor approval (1.13) + school sign-up/client creation (1.4)**. (Blocking)
5. **Forgot-password (1.8)** and password policy (1.7). (Blocking/Important)
6. **Soft-delete photo erasure (4.1) + admission-number protection (4.3)**. (Blocking)
7. **Photo review gate (4.6) + 1:1 output (4.5) + ambiguity guard (4.7)**. (Blocking/Important)
8. **Production release payment gate (3.4) + QC dispositions (3.7) + C10 lifecycle (3.2)**. (Blocking/Important)
9. **Missing modules: dispatch/delivery (C26), reprints/corrections (C25), teacher assignments + class scoping (C24), pm_assignments (C47)**. (Blocking)
10. **Audit coverage (8.1/8.2) + RLS on remaining tenant tables (2.9) + missing §17 tables (9.8–9.11)**. (Important)

## Needs owner decision (do NOT invent — PRS §6 / 12_OPEN_QUESTIONS.md)

- **OQ-01** — Database choice (C4): developer must propose PostgreSQL vs MongoDB vs hybrid; no DB is approved until the owner signs off. (Backend is already Postgres-specific — this needs retroactive approval.)
- **OQ-02** — Mobile framework (C5): Flutter is implemented but never approved.
- **OQ-03** — AI retry limits & numeric quality thresholds (C20/C29).
- **OQ-04** — Backup feasibility/cost (C58) — RPO 15 min / RTO 4 h.
- **OQ-05** — GST invoicing, settlement & seller-of-record design (C8, C50, C77–C79, C86) — blocked on CA validation.
- **OQ-06** — Retail subsidiary registration/GSTIN as seller of record for 100 % of public orders (C67, C79) — blocked on CA/legal.
- **OQ-07** — Retention schedules for backups and personal data (C33, C40, C64) — blocked on legal.
- **OQ-08** — SOW amendment for physical printing & logistics (C19, C32, C74) — blocked on contract.
- **OQ-09** — Super-Admin-set numbers: default advance %, refund limits, commission %, wallet/credit limits, SLA timings (C69, C70, C71, C76, C44) — must be configured, not hard-coded.
- **Non-OQ but undecided by any approved decision:** vendor/sub-vendor refresh-token lifetimes (§13.5 leaves these to the developer to propose and the owner to approve) — the current 14-day default must be ratified.

*End of report.*