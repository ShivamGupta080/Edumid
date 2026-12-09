# EDUMID — TRANSPORT ECOSYSTEM + ACCOUNTANT MOBILE
# MASTER ARCHITECTURE & IMPLEMENTATION-READINESS AUDIT (refresh)
Date: 2026-12-04 · Mode: READ-ONLY — NO implementation authorized
Author: Hermes Agent · Baseline: branch feat/vendor-portal-ui, HEAD e5d35c6

> Authorization: product-scope inspection + gap analysis + evidence-based
> implementation plan ONLY. No source/migration/permission/API/UI change; no
> migration executed; nothing staged/committed. This report is evidence; it
> authorizes nothing.
> NOTE: this refresh supersedes PROJECT_TRACKER/TRANSPORT_ACCOUNTANT_READINESS_AUDIT.md
> (baseline f89b3ad, 2026-12-03). That earlier file's #1 finding (Accountant is
> WEB-ONLY, mobile contradicts PRS) was RESOLVED by owner decision
> D-ACCOUNTANT-MOBILE (03 Dec 2026), which amended PRS C15/C73 to web AND mobile.

---

## 0. State baseline (proves the audit altered nothing)

Item: Value
Branch: feat/vendor-portal-ui
HEAD: e5d35c6 — docs(tracker): record OWNER-FROZEN on P-131/P-132 (B5 deferred)
Working tree: 11 modified + 23 untracked (pre-existing owner/parallel-track work — NOT touched)
Backend: running :3000, health {"status":"ok","service":"edumid-m1"} (200)
Audit mutations: NONE. No code, no migration run, no permission change, no commit.

Pre-existing in-flight work disclosed (NOT continued, was before this audit):
- 03_SOURCE_CODE/backend/migrations/2026-12-01-school-notices-complaints.sql (Dec 1)
- Modified-but-uncommitted: driver_app.dart, teacher prototype, staff consoles, school-proof.controller.ts, M8 bench doc, principal-app tracker docs
These are recorded as prior-session state, not audit output. They were not touched.

---

## 1. Owner decisions & requirements reconciled (canonical register)

- D-001 (21 Nov 2026): PostgreSQL APPROVED (07_TECHNICAL_DECISIONS.md:34).
- D-002: Flutter approved (C5 / owner decision 2; per D-PHASE1-AUTHORIZATION gate list).
- D-014 session policy: RULED 03 Dec 2026 (11_CHANGE_LOG:15). Main Vendor/Vendor Admin refresh 90 d; strict single concurrent for all roles (Super Admin may opt into multi); public/field idle 14 d / absolute 90 d; Field Exec idle 14 d; school-side idle NONE (C62); access token 15 min / school-side 365 d refresh (C61) unchanged. NOT "under review" any more — supersedes the earlier reading.
- C59 isolation: RULED — application-layer scoping PRIMARY + PostgreSQL RLS SECOND line.
- C58 backup: RULED — run feasibility with a measured PITR/restore drill FIRST; RPO 15 min / RTO 4 h remain UNVERIFIED until the drill is measured.
- D-ACCOUNTANT-MOBILE (03 Dec 2026, 11_CHANGE_LOG:12): Accountant Mobile in product scope; existing Web Console remains supported; financial permissions/restrictions UNCHANGED; additive PRS amendment C15 + C73 ("web only" → "web and mobile", mobile subject to an approved design prototype); prototype created for owner review; mobile implementation authorized only after prototype approval AND separate next-scope authorization.
- D-PHASE1-AUTHORIZATION (03 Dec 2026, 11_CHANGE_LOG:14): Phase 1 authorized, milestones M1–M9. Restrictions: D-014 separately ruled; Accountant Mobile permitted (web-only restriction resolved by D-ACCOUNTANT-MOBILE); live GPS/background location NOT activated for production until privacy/legal/owner approvals (C75 blocker + D-GPS-PRIVACY); no silent scope/business-rule/architecture changes.
- ADR-005 / D-020 (26 Nov 2026): Vice Principal (C88) + School Coordinator (C89), campus-scoped, Principal-subordinate.
- R-1 attendance correction: self-service (Teacher/Principal mark/correct/save directly; no separate approval).
- R-2 delegation: "delegations" table model — time-boxed, client-scoped, audited, grant/revoke lifecycle, authority ≤ delegator.
- R-3 Razorpay webhook correlation: DEFERRED (owner) — P-131/P-132 OWNER-FROZEN.
- B5 direct checkout: FROZEN (owner, 03 Dec 2026, option (b)) — keep deferred; do NOT reuse public retail checkout for school orders; NO client_orders until explicit approval. P-131/P-132 frozen.
- B2 session policy: configurable (D-014-ruled values above).
- Class deletion: approved — soft-delete only, no deletion while active students assigned, historical refs + audit preserved (migration 0027).
- C75 / D-GPS-PRIVACY / B3: live GPS / background location NOT activated for production — privacy/legal approval NOT granted (B3, FOUR_DAY_BLOCKERS.md:10). Stays disabled/mock.

---

## 2. Transport ecosystem — current state (evidence-verified)

### 2.1 Backend module (03_SOURCE_CODE/backend/src/modules/transport/) — COMMITTED (9d62c9a)
- Registered (app.module). Routes all @RequireScope('client'), NO @RequirePermission:
  - POST /transport/locations — GPS fix upsert (driver_locations, ON CONFLICT driver_id).
  - GET  /transport/locations — every driver's latest fix + stale flag (>60s).
  - GET  /transport/drivers — school driver registry.
- Enforcement: client-scoped only. report() takes a BODY-SUPPLIED driverId and verifies it belongs to the caller's school (WHERE id=$1 AND client_id=$2). A driver DEVICE has no scoped identity — the documented follow-up (driver role + device tokens so only the driver's own device posts its fix) is NOT built.
- No driver-action audit (no audit_events write in transport.service.ts).

### 2.2 Migration 0026_transport_gps.sql — COMMITTED (9d62c9a)
- transport_drivers(id TEXT PK, client_id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled, created_at, updated_at).
- driver_locations(driver_id PK FK CASCADE, client_id, lat, lng, speed, heading, ts).
- RLS: both tables client-scoped (current_setting app.client_id) — second line (C59).
- Seed: 4 demo drivers (d1–d4) for demo client db3e60e5-… + initial fixes for d1/d2.
- Header documents: "No driver role exists in the backend yet ... POST is client-scoped for now ... documented follow-up (driver role + device tokens) when the driver app lands."
- transport_drivers has NO user_id / route_id / vehicle_id — driver→user identity link and structured route/vehicle binding NOT built (route/vehicle are free TEXT).

### 2.3 Driver role + permissions
- driver role EXISTS — seeded migration 0001_identity_tenancy.sql:194 ('driver','Driver',TRUE).
- 0 permission grants. NO transport.* permission keys exist in permissions (grep of migrations + src: none).
- NEXT_SCOPE_PACKAGE §5 line 91 says "No driver role key exists" — this is OUTDATED/CONTRADICTED by 0001:194; the role key exists, the permissions do not.

### 2.4 Driver mobile app (03_SOURCE_CODE/mobile/lib/driver/) — committed
- Faithful Flutter port of driver_app_prototype.html (driver_app.dart, driver_screens.dart, driver_data.dart) + dashboards/driver_dashboard.dart. Routed role_router.dart:116 (case 'driver').
- Disposition: LIVE notifications (GET /notifications + POST /:id/read). HONEST-BLOCKED: live GPS movement (B3 — no legal/privacy approval), trip submit (no trip endpoint — status kept in-memory only), route assignment/registry (driver linkage not built), boarding actions (no write endpoint — prototype cites POST /staff/bus-manifest/:routeId but the live backend has no boarding write), one-tap guardian call (permission unconfirmed). Design stubs for GPS chip/settings.
- NOTE: this is a prototype-port artifact, NOT an authorized implementation. NEXT_SCOPE_PACKAGE §5 line 89: owner ruling AUTHORIZED backend driver-linkage build ONLY; driver mobile app EXPLICITLY EXCLUDED ("any Flutter change").

### 2.5 Principal transport flows (03_SOURCE_CODE/mobile/lib/principal/principal_transport_flows.dart)
- STILL SAMPLE / local-demo (honest-blocked): "registry stays sample" (:128); "Route assignment is a local demo action — the transport registry stays sample" (:176-177); LIVE GPS = mock GPS card, deterministic, no google_maps dep (:183,:212); "Trip list is sample (no live trip endpoint wired for principal)" (:243); "Student list is sample, grouped by the assigned route" (:278).
- GAP: the backend live endpoints (GET /transport/drivers, GET /transport/locations) and api.dart clients (transportDrivers(), transportLocations()) EXIST, but the Principal transport screen does NOT consume them — it still renders sample data.

### 2.6 GPS release scope (C75 / D-018 / B3)
- C75 (Master PRS §3.11/§7.1, line 355) still lists bus tracking / live GPS as Phase 2.
- D-018 (owner, 22 Nov 2026): moved bus tracking + live GPS from Phase 2 to Phase 1 (amending C75); formal PRS C75 text update pending §26 change control.
- B3 (FOUR_DAY_BLOCKERS.md:10): "Live GPS / background location — C75 privacy NOT approved — Stay disabled — C75 legal/privacy approval." PENDING.
- Verdict: release-scope change recorded (D-018) but legal/privacy approval for live GPS NOT granted → live GPS stays disabled/mock. Formal PRS C75 text not yet updated.

---

## 3. Accountant Mobile — current state (evidence-verified)

### 3.1 Owner decision (resolves the prior audit's #1 contradiction)
- D-ACCOUNTANT-MOBILE (03 Dec 2026) amended C15 + C73: Accountant/Billing Clerk = web AND mobile (mobile subject to an approved design prototype). Web Console remains supported. This REPLACES the prior audit's "Accountant is web-only" finding.

### 3.2 Backend role — school_accountant (migration 0030_accountant_role.sql, COMMITTED 4733a3a)
- INSERT INTO roles ('school_accountant','School Accountant',TRUE). Additive only.
- KEY note: 'school_accountant' (NOT 'accountant'). The backend reserves 'accountant' for the C70 VENDOR refund processor (docs-wallet.service.ts REFUND_PROCESSOR_ROLES / isAccountant) which gates processRefund on role alone with no vendor/client scope check — reusing it for a school-side user would let a School Accountant process refunds across tenants. 'school_accountant' is distinct.
- NO permission keys added — the client finance routes it uses are @RequireScope('client') with no @RequirePermission key, so a bare client-scope role passes without a grant. Settlement/expenses/periods/reconcile/profit endpoints are vendor + super_admin ONLY (C83/C85/C77), NOT for this role.

### 3.3 Mobile app (03_SOURCE_CODE/mobile/lib/accountant/) — committed (b33f4e5 + 4733a3a)
- Routed role_router.dart:92 (case 'school_accountant'). Note: backend reserves 'accountant' for the C70 vendor refund processor, so the school role key is 'school_accountant'.
- LIVE school-side finance: fetches GET /client/invoices on launch; threads the live ledger to Home (KPIs + pending), Invoices and Payments screens; sample [AData] fallback is clearly-labelled and never passed off as live.
- HONEST-BLOCKED: settlement, expenses, periods, reconcile, profit — financeScopeReason: "School-side finance aggregation (vendor settlements payable, school expenses, platform periods, school P&L) is vendor/platform finance per C83/C85/C77 — the backend exposes NO client-scoped read for it. The School Accountant sees the billing ledger + receipts (live); these reports await an owner-authorized client-scoped finance endpoint."
- Web Console (02_DESIGN/Web_Console/staff_accountant_console.html, 410 KB) remains supported per D-ACCOUNTANT-MOBILE.

### 3.4 Tests
- accountant_app_widget_test.dart — 3 testWidgets: (1) home renders identity + live KPIs derived from the ledger; (2) settlement action opens the honest-blocked screen with "Why is this blocked?"; (3) billing nav shows live invoice ledger rows, sample banner must NOT appear when live. Matches P-901 "3/3".
- accountant_data_test.dart — AData finance math group (totalBilled/collected/outstanding/pending/invStatusLabel/inr/invIsPaid) + normalizers group (invoice_no/kind/amount/paid_amount/status). ~12 tests.
- GAP: GET /client/invoices is e2e-tested as PRINCIPAL (student-identity-staff-finance.e2e-spec.ts:168 "principal lists own school invoices"), NOT as school_accountant. No test proves the accountant ROLE reaches the endpoint (the route is scope-only so it would pass, but the role is untested).

---

## 4. Implementation-readiness matrix

Feature: Ready? Gate / blocker
- Transport backend registry + GPS map slice: BUILT + COMMITTED (module + 0026, 9d62c9a)
- Transport driver identity link (transport_drivers.user_id): NOT BUILT — additive column; owner-authorized build (NEXT_SCOPE §5 task 2)
- Transport route/vehicle binding endpoints: NOT BUILT — bind on free TEXT route/vehicle cols; no entity (task 3)
- Transport driver role permissions: NOT BUILT — driver role exists (0001:194) but 0 grants; no transport.* keys (task 1)
- Transport RBAC/ABAC own-driver scoping: NOT BUILT — report() is client-scoped, body-supplied driverId (task 4)
- Transport driver-action audit: NOT BUILT — no audit_events write (task 5)
- Driver mobile app: UI PORT ONLY — LIVE notifications; GPS/trip/boarding honest-blocked (B3). NOT AUTHORIZED (NEXT_SCOPE §5 excludes any Flutter change)
- Live GPS tracking: DISABLED — B3/C75 legal/privacy approval NOT granted; stays mock
- Bus manifest endpoint: BUILT — GET /staff/bus-manifest/:routeId, tested (student-identity-staff-finance:257, no parent PII)
- Accountant role + client scope: BUILT — school_accountant (0030), scope-only routes
- Accountant mobile live invoices + KPIs: BUILT — GET /client/invoices, 3/3 widget tests
- Accountant settlement / P&L / periods: HONEST-BLOCKED — vendor/platform finance (C83/C85/C77), no client-scoped read
- Accountant web console: EXISTS — staff_accountant_console.html
- Principal transport live wiring: NOT BUILT — screen still sample; endpoints unused

---

## 5. Dependencies (evidence-based)

Transport driver linkage (backend only — NEXT_SCOPE §5, owner ruling; no mobile, no live GPS):
1. Driver role permission seed (transport.driver.view_own, transport.fix.report + grant to driver) — role key exists, perms missing.
2. transport_drivers.user_id additive column (identity link) — prerequisite for server-resolved own-driver.
3. report()/locations()/drivers() refactor to server-resolve the caller's own driver (drop body-supplied driverId for driver role; keep school path) — requires 2.
4. Route/vehicle binding (PATCH, school-admin, campus-scoped C22) — requires the route/vehicle text cols (present).
5. Audit hook on driver actions (fix report, bind/unbind).
6. e2e + unit tests for /transport/locations and /transport/drivers (currently NONE).
- Externally gated: driver mobile app (B3 + not authorized), live GPS activation (B3/C75).

Accountant:
- Live invoices/KPIs work now (scope-only route). Settlement/expenses/periods/profit need an OWNER-AUTHORIZED client-scoped finance aggregation endpoint (C83/C85/C77 boundary) — currently honest-blocked.
- Add a school_accountant-as-role e2e for GET /client/invoices (currently principal-tested only).

---

## 6. Gaps / escalations for owner

1. Principal transport app still renders SAMPLE data even though the live backend endpoints exist and are committed — wiring it is an authorized-build item, not done.
2. Transport GPS endpoints have NO test coverage (no .spec.ts, no e2e for /transport/locations or /transport/drivers).
3. Driver mobile app is a prototype-port with no dedicated test file (only role_router coverage) and is NOT an authorized implementation (NEXT_SCOPE §5 excludes any Flutter change).
4. Accountant mobile build (b33f4e5) vs D-ACCOUNTANT-MOBILE sequencing ("implementation authorized only after prototype approval AND separate next-scope authorization") — the build is honest and matches the approved prototype, but the authorization chain (prototype approval + next-scope) is not provable from the repo. Confirm with owner.
5. Migration 0030 dev-DB applied state NOT re-verified (read-only audit used no DB credentials; backend :3000 healthy). Migration is committed in repo.
6. NEXT_SCOPE_PACKAGE §5:91 ("No driver role key exists") is contradicted by migration 0001:194 (driver role IS seeded) — package needs a correction.
7. Formal PRS C75 text not yet updated for D-018 (live GPS now Phase 1 scope but PRS still lists Phase 2).

---

## 7. Evidence-based implementation plan (READY IF/WHEN AUTHORIZED — NOT EXECUTED)

### 7.1 Transport driver linkage (backend only, per owner ruling NEXT_SCOPE §5)
1. Additive migration: transport_drivers.user_id UUID REFERENCES users(id) (nullable, unique) + seed transport.driver.view_own / transport.fix.report + grant to driver role.
2. PATCH /transport/drivers/:id (school-admin) — bind route/vehicle (school-scoped; C22 no cross-campus).
3. Refactor report()/locations()/drivers() to server-resolve the caller's own driver for the driver role (empty-not-leak; never body-supplied id for driver).
4. Audit driver actions (bind, fix report) into audit_events.
5. Tests: authorized/unauthorized/own-driver-only/isolation; e2e for the two GPS endpoints. TDD (RED first).
6. Commit migration + module changes as one coherent reviewed set.

### 7.2 Accountant — keep live invoices/KPIs; escalate the rest
- Keep GET /client/invoices live (scope-only). Add a school_accountant-role e2e.
- Settlement/expenses/periods/profit remain honest-blocked until the owner authorizes a client-scoped finance aggregation endpoint (C83/C85/C77 boundary).

### 7.3 Principal transport — wire live registry + locations (endpoints exist)
- Replace sample/registry + mock GPS with transportDrivers()/transportLocations() when authorized; live map stays B3-gated.

---

## 8. Audit non-alteration statement

This audit performed only read operations (file reads, source/migration inspection, git status/log, read-only endpoint health probe). No source, migration, permission, API, UI or config change; no migration executed; nothing staged/committed. All pre-existing modified + untracked files (11 + 23) remain untouched by this audit. This report is a NEW file (07_AI_AGENTS/Reports/TRANSPORT_ACCOUNTANT_READINESS_AUDIT_2026-12-04.md); no existing file was overwritten.
