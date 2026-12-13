# EdumID Principal App — Implementation Readiness Report

> **STATUS: PLANNING / READINESS ARTIFACT — NOT AN AUTHORISATION TO BUILD.**
> Authored under **RCN-12 Option 2: Phase 1 remains NOT AUTHORIZED** (`OWNER_REVIEW_DECISIONS.md` §F). Nothing here may be implemented until the owner (a) approves the relevant design deliverables and (b) **explicitly authorizes Phase 1**. Technology approval (PostgreSQL/Flutter) is **not** Phase 1 authorization.
> This report is the owner-requested readiness package for the approved 246-interaction baseline. It complements — does not replace — the existing tracker set (`MASTER_PROGRESS.md`, `BUTTON_INTERACTION_INVENTORY.md`, `PROTOTYPE_COMPLIANCE.md`, `B5_CHECKOUT_ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `OWNER_REVIEW_REPORT.md`).
> **Strict boundary:** no source change, no schema/migration change, no migration execution, no database operation, no prototype change, no staging, no commit. All existing project work preserved.

---

## 1. Approved 246-interaction baseline (Decision 1)

The full-scope audit (`PRINCIPAL_FULL_SCOPE_246_INTERACTION_AUDIT.md`) is **APPROVED** as the current interaction baseline. This accepts it as a **planning** baseline only — it does **not** authorize implementation and does **not** establish that all workflows are complete.

| Category | Previous 148 | New 98 | **Total 246** |
|---|---:|---:|---:|
| **LIVE** | 36 | 1 | **37** |
| **HONEST-SAMPLE** | 6 | 1 | **7** |
| **DEAD-BUTTON** | 18 | 20 | **38** |
| **MISSING** | 61 | 71 | **132** |
| **SHARED-CONTROL** | 24 | 5 | **29** |
| **UNCERTAIN** | 3 | 0 | **3** |
| **Total** | **148** | **98** | **246** |

Verified: 246 unique identifiers, zero duplicate counting, zero accidental omission, consistent rules. **No interaction may be silently removed or reclassified** (Decision 1). The 3 UNCERTAIN remain so (Decision 2).

---

## 2. Three unresolved interaction decisions (Decision 2)

These three interactions stay **UNCERTAIN**. Their workflow, role permissions and business rules are **NOT invented here** — each gets a decision brief (prototype context, current implementation, expected behaviour, possible permission models) for the owner to rule.

### 2.1 `approve-correction` — Authorize attendance-correction override

- **Prototype context:** `principal_app_prototype.html:4345` — attendance-correction list item (`attCorrections`, defined `:3426`; "Pending Principal" pill `:4330`); button `<button class="btn filled" data-act="approve-correction" data-id="…">Authorize override</button>`.
- **Intended behaviour (`:6992`):** set `attCorrections[i].status = 'Approved'`, re-render, snackbar `"Override authorized for <student> · audited (C16)"`.
- **Current implementation:** **absent** — no `approve-correction` handler in `03_SOURCE_CODE/mobile/lib/principal/*.dart` (grep = 0 hits). No backend correction-approval endpoint exists (attendance module has only `PATCH /attendance/:id/override`, `attendance.controller.ts:60`, which is a direct override, not a teacher-submitted-correction approval).
- **Expected behaviour (proposed, NOT decided):** a teacher submits an attendance correction → principal authorizes/rejects → teacher notified → change audited (C16). The prototype models the correction as already carrying an id, a student and a status; the action flips status.
- **Possible permission models (owner to rule):**
  1. `attendance.override` permission (already in the principal RBAC permission list, `:3015`) gates authorize; reject is the same permission.
  2. A distinct `attendance.correction_approve` permission (new) separating "correct my own" from "authorize someone else's correction".
  3. Principal-only, campus-scoped (`PR_canOnCampus`), mirroring the override/delete gates — but the prototype renders the two buttons **ungated** (`:4345`), so the prototype itself gives no permission hint.

### 2.2 `reject-correction` — Reject an attendance correction

- **Prototype context:** `principal_app_prototype.html:4345` — `Reject` button (`data-act="reject-correction"`).
- **Intended behaviour (`:6993`):** `attCorrections[i].status = 'Rejected'`, snackbar `"Correction <id> rejected · teacher notified"`.
- **Current implementation:** **absent** in the Flutter app; no backend reject endpoint.
- **Expected behaviour:** same correction workflow as 2.1, rejection branch; teacher notification is client-side toast in the prototype (no push/email channel decided).
- **Possible permission models:** same set as 2.1. If reject is a distinct action from authorize, a `attendance.correction_reject` permission may be needed; the prototype treats both as one screen action.

### 2.3 `delegate` — Manage proof approvers / delegation

- **Prototype context:** `principal_app_prototype.html:4748` — proofs screen: `<button data-act="delegate">Manage delegates</button>`, gated by `PR_canOnCampus(PR_RBAC.campus) && PR_can('proof.delegate')`, tooltip "Principal only".
- **Permission model in prototype:** `proof.delegate` is in the principal RBAC permission list (`:3015`); `PR_can('proof.delegate')` (`:3018`, `:3028`); the sibling `assign-approver` chip (`:4514`, gate `:3048`) uses the **same** `proof.delegate` permission. So "delegate" and "assign-approver" are one permission family.
- **Intended behaviour:** open a delegate-management surface (assign an approver to a proof / manage who may approve on the principal's behalf). Prototype only renders the gate + snackbar; the actual delegate sheet is not built in the prototype.
- **Current implementation:** **absent** — no `delegate` handler in the Flutter app; no grant/revoke delegation endpoint in the backend (grep = 0 hits).
- **Expected behaviour (proposed, NOT decided):** a delegation is a grant of a proof-approval authority to a named staff member, unit/campus-scoped, audited (C59/C16).
- **Possible permission models (owner to rule):**
  1. `proof.delegate` (existing permission) — principal may delegate to any staff on their campus.
  2. A subordinate delegation scope (delegate within own unit only) vs cross-campus (rejected by C22 — each campus independent, no cross-campus access).
  3. Delegation authority is a **new** `proof_delegations` table + grant/revoke endpoint (no such table/endpoint exists) — or is modeled as the existing proof `assigned_approver` field (if present).

> **All three are prototype-only today.** The owner should rule: (a) keep as planned-feature (build later), (b) defer/hide (no fake success — the no-fake-success rule requires hiding what has no backing), or (c) approve a specific permission model. Until ruled, they remain UNCERTAIN and are excluded from any implementation milestone.

---

## 3. Revised dependency order (Decision 3)

The owner-approved dependency order replaces the earlier R0–R4 sequencing. **This is a proposed order, not implementation authorization.**

| # | Stage | Why here |
|---|---|---|
| **0** | **Authentication, tenant isolation, RBAC/ABAC foundations** | Everything downstream depends on a correct principal identity, a verified school/client scope (`resolveClient` + `@RequireScope`), and a working permission gate. No gap can be safely wired without the auth/scope foundation being correct and testable. |
| **1** | **Core school operations** | Classes, complaints, notices, attendance, forms — the highest-frequency principal actions; smallest new-concept surface (most already have endpoints). |
| **2** | **Student management** | New-student workflow, student studio sub-workflows, custom fields. Depends on 1 (classes) and 0 (scope). |
| **3** | **Commerce and checkout** | Cart + direct order. Depends on the B5 sign-off (OD-4) and the money model (GST/D-005, OD-3). |
| **4** | **Payments and orders** | Order lifecycle + payment intent. Depends on 3 (an order must exist before payment). Reuses the existing finance payment-intent + webhook (Decision 4). |
| **5** | **Proof and production** | Bulk sign-off, reprint approve/reject, signature, production stage transitions. Depends on 0 (permissions) and 3/4 (orders that drive production). |
| **6** | **Staff/access management UI and delegation** | RBAC/ABAC toggles, custom-role builder, user sheet, delegation grant/revoke. Depends on 0 (the RBAC/ABAC foundation is stage 0; the UI surfaces it here). |
| **7** | **Reports and exports** | Export/PDF endpoints for reports. Lowest dependency; can be parallel after 1. |
| **8** | **Profile and settings** | Profile edit, signature, lock, correction, delegation UI. Depends on 0 (auth) and 6 (delegation). |

> The three UNCERTAIN interactions (Section 2) sit in stages 1 (corrections) and 6 (delegation) but are **excluded** until ruled.

---

## 4. Existing API reuse assessment (Decision 4)

Inspection of the **actual** implementations and contracts (not the summaries). **No endpoint modified.**

### 4.1 `POST /client/payments/initiate` — `finance.controller.ts:49-54` → `finance.service.ts:334-346`

- **Scope/authz:** `@RequireScope('client')`; `ClientInitiatePaymentDto extends InitiatePaymentDto { invoice_id?, amount?, currency?, gateway?, gateway_ref? }`.
- **Contract:** requires `invoice_id`; server-side tenant check `SELECT * FROM invoices WHERE id=$1 AND client_id=$2` (the invoice MUST belong to the caller's own school — never a body-supplied foreign id). Calls `recordPaymentIntent(invoice_id, inv, dto)`.
- **Semantics:** records a **'pending'** payment against the school's invoice; **never** sets 'successful' — only the verified Razorpay webhook (`handleRazorpayWebhook`, `finance.controller.ts:62-68`, public, signature-verified, `finance.service.ts:280-290`) does (C87/BR-090). Reuses the C81 Razorpay payment-link + `confirmationUrl` (`:360-364`) when `RAZORPAY_ENABLED`.
- **Reuse for B5:** **PARTIAL — reusable as the payment-intent leg**, but it requires a pre-existing **school-owned invoice**. It does NOT create the order or invoice. B5 must create the order + advance invoice first, then call this endpoint (or its `recordPaymentIntent`) — do **not** duplicate the payment mechanics (Razorpay link, intent record, webhook→Successful).

### 4.2 `POST /public/checkout` — `public.controller.ts:41-46` → `public.service.ts:82-256` (module `public/`, migration 0022)

- **Scope/authz:** **PUBLIC** — `@Public()`, no auth guard, no `@RequireScope`; only `PublicRateLimitGuard` (10/min, money action) + strict DTO validation (`CheckoutDto`: `items[] CartItemDto{product_id,qty,options}`, `customer{name,email?,phone?,school?}`, `address`, `idempotency_key`).
- **What it does (a complete direct-order path):** validate cart lines against the catalogue (`resolveLines` — purchasable only, MOQ, `publicRate`) → compute total + **50% advance (C82)** → resolve the **Default Main Vendor** retail subsidiary (`resolveSubsidiary`, C67 — refuses 503 if missing) → **create a NEW `clients` row** for the buyer (owned AND serviced by the subsidiary, C79) → `projects` → `print_orders` ('confirmed', NOT 'released' → production blocked until verified advance) → advance `invoices` → `payments` ('initiated') → `public_orders` (opaque `public_ref` + idempotency) → `audit_events`. Returns order + advance + payment_link + `status:'awaiting_payment'`.
- **Caveat (recorded, not invented):** when Razorpay outbound is enabled it creates a real payment link and sets `gateway_ref = plink_...`; the current webhook correlates on `payment.entity.id` (pay_...), so a link-id capture is flagged `NO_PAYMENT_INTENT` (C87 safe side). Completing the loop needs a webhook follow-up to also match the link id — recorded as a known gap, not silently fixed.
- **Reuse for B5:** **NOT a fit for school-principal direct-order.** It forces the buyer to be a **new retail client** per checkout (C67/C79). For a school ordering for itself, the client must be the **Principal's own school** (C22: each campus is an independent school; the school is the client). Reusing `/public/checkout` would create a duplicate/separate client instead of ordering against the school's existing client. **However, its insert sequence (client/project/order/invoice/payment/audit in one transaction, RLS GUCs, idempotency, C67/C79/C82/C87) is a proven template** for a school-scoped `POST /client/orders`.

### 4.3 Decision-4 conclusion

- **Do not modify** either endpoint.
- **Do not propose duplicate endpoints** for the payment leg — reuse `finance`'s `recordPaymentIntent` + Razorpay link + `handleRazorpayWebhook` (C87).
- **A new `POST /client/orders` is still required** for B5 (no existing endpoint creates an order against the **school's own** client; `/public/checkout` is the wrong client model). Build it by re-scoping the proven `/public/checkout` insert sequence to `@RequireScope('client')` + `resolveClient`, with the school as the client and `client_orders`/`client_order_items` (per `B5_CHECKOUT_ARCHITECTURE.md`). The payment leg then reuses 4.1.

---

## 5. Required architecture and PRS amendments

All **proposed** — none applied. Source of authority for each is the referenced owner-approved decision; the Master PRS is changed only via §26 change control.

| # | Amendment | Document | Status |
|---|---|---|---|
| **A-1** | B5 direct-order: `client_orders` + `client_order_items`, `POST /client/orders` (school-owned client, RLS, idempotent, audited), order lifecycle (Requested→Approved→In Production→Dispatched→Delivered, C36·C26) | `B5_CHECKOUT_ARCHITECTURE.md` | **Proposed** — needs OD-4 sign-off |
| **A-2** | B5 payment leg reuses `finance` payment-intent + Razorpay webhook (C87) — **no duplicate payment endpoint** | `B5_CHECKOUT_ARCHITECTURE.md` §11 (D-B) | **Proposed** (Decision 4) |
| **A-3** | GST on client direct orders (18%? B2B vs B2C?) | `B5_CHECKOUT_ARCHITECTURE.md` §11 (D-A) | **Blocked on D-005 (CA)** |
| **A-4** | C75 privacy on direct orders (which identity fields the vendor sees) | `B5_CHECKOUT_ARCHITECTURE.md` §11 (D-C) | **Proposed** — needs CA/owner |
| **A-5** | Class-deletion rows in D-register + change log + proposed PRS C91 via §26 + migration 0027 header + e2e spec | `OWNER_REVIEW_DECISIONS.md` §A.5 | **Proposed** — GATE-2 batch |
| **A-6** | D-021-A login rows + PRS C91 | `OWNER_REVIEW_DECISIONS.md` §C.4 | **Proposed** — GATE-2 batch |
| **A-7** | RCN-12 canonical corrections F-1/F-2 (`PROJECT_STATUS.md`, `m1-foundation-design.md` supersession) | `OWNER_REVIEW_DECISIONS.md` §F | **Proposed** — GATE-2 batch |
| **A-8** | D-014 session policy values (C61/C62 baseline: school-side idle = **none**; idle/absolute/concurrent configurable) | `Reports/PreM1_Review/02_D014_Session_Policy_Review.md` | **Under review** — OD-2 |
| **A-9** | RBAC/ABAC + delegation write model (no grant/revoke endpoint exists; needs a permission + `proof_delegations` or `assigned_approver` decision) | this report §2.3 | **New — needs owner ruling** |

---

## 6. Blockers and external dependencies

| ID | Blocker | Impact | External? |
|---|---|---|---|
| **B4** | Postgres `data` cluster crash (`0xC0000142`, child backend `STATUS_DLL_INIT_FAILED`) — portable cluster `C:/Users/shiva/AppData/Local/pg/data` (:5433) starts then a backend dies. **Environmental** (Windows DLL/AV/process-env), NOT a code bug. Owner has **ruled NO recovery this engagement.** | Blocks ALL live end-to-end verification (e2e, API-200 proofs, 62/62 re-run). Code-writing/audit not blocked. | **OD-7** (owner authorizes recovery or provides a healthy DB) |
| **B5** | Checkout direct-order — prototype cart purchase has no backend model; commerce read-only. Architecture proposed (`B5_CHECKOUT_ARCHITECTURE.md`), NOT implemented. | Blocks 4 checkout interactions + order-create path. | **OD-4** (sign-off) |
| **B2** | D-014 session policy — values not finalized; C61/C62 baseline fixed. | Blocks session/token finalisation. | **OD-2** (owner rule) |
| **B1** | Demo commerce tables empty (0 rows) — screens wired, honest-sample fallback until seeded. Seeding is data-ops, not app code. | Blocks LIVE proof of commerce screens. | Seeding decision |
| **B3** | Live GPS movement needs a real driver app / GPS feed (map functional). | Blocks live transport tracking. | Driver app / feed |
| **GST** | D-005 GST treatment — **CA validation required**. | Blocks B5 money model (A-3). | **CA (external)** |
| **C75** | Privacy boundary on direct orders — CA/legal input. | Blocks B5 vendor projection (A-4). | **CA (external)** |
| **Razorpay** | Outbound env-gated (`RAZORPAY_ENABLED` + keys); webhook correlation caveat (link id vs pay id — §4.2). | Payment-link real vs placeholder. | Credentials |
| **Shiprocket** | Env-gated; no client-acknowledge endpoint (C26). | Delivery ack + received_qty. | Gateway |

---

## 7. Screen-by-screen implementation milestones (mapped to Decision-3 order)

Screen reference: `PROTOTYPE_COMPLIANCE.md` (49 screens: present 17 · partial 22 · divergent 10 · missing 0). Each milestone lists the screens it closes.

| Milestone | Decision-3 stage | Screens / scope | Gap surface |
|---|---|---|---|
| **M0 — Auth & scope foundation** | 0 | `login`, `principal` (auth gate), all `resolveClient` + `@RequireScope` routes, RBAC/ABAC permission resolution | Session/token (A-8), tenant-isolation tests, permission-gate correctness |
| **M1 — Core school operations** | 1 | `classes`, `complaints`, `notices`, `attendance`, `forms`, `formset`, `overview` KPI | 78 gaps in core ops group (assign-class/assign-role/assign-subject, notifications, formset Save/Required/Show, complaints close/reopen, notices mark-all-read already live) |
| **M2 — Student management** | 2 | `students`, `student_detail`, `new-student`, student studio (designs/rules/proofs/approval/changes) | 23 gaps (new-student bulk import, studio sub-workflows, custom fields) |
| **M3 — Commerce & checkout** | 3 | `catalog`, `cart`, `checkout` | 15 gaps (cart qty/add/remove, quote accept/decline, save-address, step) |
| **M4 — Payments & orders** | 4 | `purchase`, `orders`, `order_detail`, `invoices`, `payments` | 12 gaps (pay-init, approve/reject/submit request, open order/request, download PO, send-print, mark-received) |
| **M5 — Proof & production** | 5 | `proofs`, `proof_detail`, `reprints`, `production`, `distribution`, `proofs` bulk bar | 9 gaps (bulk sign-off, reprint approve/reject, signature, pa-send) |
| **M6 — Staff/access & delegation** | 6 | `access` (RBAC/ABAC/custom role), `users`, `user_sheet`, `delegation` | 23 gaps (RBAC/ABAC toggles, custom-role builder, user status actions, delegation grant/revoke) |
| **M7 — Reports & exports** | 7 | `reports`, `export` | 2 gaps (export-reports, download-report) |
| **M8 — Profile & settings** | 8 | `profile`, `settings`, `signature`, `security` | 11 gaps (profile edit, photo, lock/unlock, correction, signature, deactivate/reactivate) |

> Milestone counts are the Decision-3 grouped gap counts from the audit; UNCERTAIN (3) are excluded until ruled (Section 2). Milestone order is the owner's proposed dependency order — **not** an authorization to build.

---

## 8. Acceptance criteria per milestone

Each milestone's DoD is verifiable; a milestone is not complete until every criterion holds against a **healthy DB** (B4/OD-7) for DB-backed ones.

| Milestone | Acceptance criteria |
|---|---|
| **M0** | `flutter analyze lib/principal/ lib/api.dart` 0 errors; every principal route resolves a verified `client` scope; no cross-tenant read (each query scoped by `resolveClient`); permission gate returns 403 for a missing `@RequireScope`; session values read from config (never hard-coded), C61/C62 baseline preserved (school-side idle = none). |
| **M1** | Every core-op control in the audit is LIVE (real endpoint) or HIDDEN (no fake success); class-deletion 21/21 acceptance re-run green on healthy DB + new e2e spec (block→409, restore, cross-tenant 404) passes; complaints escalate + close/reopen wired to PATCH; notices mark-all-read verified. |
| **M2** | New-student create/import works (POST /school/students, bulk import path); student studio sub-workflows (design/rules/proofs/approval/changes) wired to real endpoints; custom-field add/del/toggle persisted (form-definition write API); no fabricated success. |
| **M3** | Cart is a real order draft (not a local `_qty` map); quote accept/decline wired to a quote endpoint; `POST /client/orders` exists (B5, A-1) and is client-scoped; server-side total recompute matches the prototype `PR_ecTotals`; GST read from config (never hard-coded) — A-3. |
| **M4** | Payment intent via the REUSED finance path (Decision 4) — no duplicate payment endpoint; order lifecycle Requested→Approved→In Production→Dispatched→Delivered (C36·C26) enforced; production blocked until server-verified advance (C87); webhook signature-verified; cancel only while Requested; audit rows present. |
| **M5** | Bulk proof sign-off (multi) works; reprint approve/reject single+bulk wired; production stage transitions audited; delivery acknowledge (C26) exists or is honestly hidden; no fake-success SnackBar remains on proofs/production. |
| **M6** | RBAC/ABAC toggles persist (write API) or are honestly hidden (design-preview only is a fake success today); custom-role builder persists; user status actions (deactivate/reactivate/restore/restrict/force-logout) wired; delegation grant/revoke uses the owner-ruled permission model (A-9). |
| **M7** | Report export produces a real file (PDF/CSV) via a real endpoint; download works; no sample-only export. |
| **M8** | Profile edit persists (PATCH /school/profile or new); signature upload/lock persists; profile lock/unlock + correction workflow wired; deactivation flows audited; sign-out is a real logout (not a no-op). |

> Every criterion assumes **GATE-1 (Phase 1 authorization)** and, where flagged, the matching owner decision (Section 9). No criterion is met today; this is the intended DoD, to be confirmed at build time.

---

## 9. Exact owner approvals required before development

**Nothing below is granted. Each is a hard gate.**

| # | Approval | Blocks | Status |
|---|---|---|---|
| **GATE-1** | **Phase 1 authorization** (RCN-12 Option 2 remains final until then) | Every milestone | **NOT AUTHORIZED** |
| **GATE-2** | Amendment batch (A-5, A-6, A-7 + four reconciliation reports) | Canonical doc/register edits | **Pending** |
| **OD-1** | Amend batch approval (same as GATE-2) | All doc edits | **Pending** |
| **OD-2** | **D-014 session policy** rule | M0 (session values) | **Under review** |
| **OD-3** | **GST/D-005** (CA) on client direct orders | M3 money model | **Blocked on CA** |
| **OD-4** | **B5 direct-order sign-off** (client_orders + POST /client/orders) | M3, M4 | **Pending** |
| **OD-5** | **C75 privacy** on direct orders (CA) | M3 vendor projection | **Blocked on CA** |
| **OD-6** | Class-deletion e2e spec authorization | M1 (VERIFIED_COMPLETE) | **Pending** |
| **OD-7** | **B4 Postgres recovery** (or healthy DB) | All live verification | **Owner ruled NO this engagement** |
| **OD-8** | Dead-button/missing-control disposition (build vs hide) | Every milestone's completeness | **Pending** |
| **R-1** | Ruling on `approve-correction` / `reject-correction` (2.1/2.2) | M1 (attendance corrections) | **UNCERTAIN** |
| **R-2** | Ruling on `delegate` permission model (2.3, A-9) | M6 (delegation) | **UNCERTAIN** |
| **R-3** | Razorpay webhook link-id correlation fix (or accept placeholder) | M4 payment confirmation | **Recorded gap** |

**Critical path:** GATE-1 → (OD-2, OD-4, OD-3) → M0 → M1…M8. B5 (M3/M4) is gated behind OD-3 (externally blocked on CA) and OD-4; **M3 cannot start until the CA rules GST** or the owner de-scopes GST to a provisional configurable default.

---

## Non-finality

This readiness report is a **planning artifact**. It is **NOT** an authorization to build, does **not** modify any approved decision, and does **not** change any source/schema/prototype. All phases are gated on GATE-1 (Phase 1 authorization) plus the owner decisions listed. The existing implementation, the owner-authored 62/62 test suite and its historical authorship, and all prototype/source files are **preserved untouched**. The three UNCERTAIN interactions' workflows and permission models are **not invented** here.
