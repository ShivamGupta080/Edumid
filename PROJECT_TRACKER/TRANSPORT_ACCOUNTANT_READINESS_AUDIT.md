# EDUMID — TRANSPORT ECOSYSTEM + ACCOUNTANT MOBILE
# MASTER ARCHITECTURE & IMPLEMENTATION-READINESS AUDIT
**Date:** 2026-12-03 · **Mode:** READ-ONLY — NO implementation authorized
**Author:** Hermes Agent · **Baseline:** branch `feat/vendor-portal-ui`, HEAD `f89b3ad`

> **Authorization:** Product-scope inspection + gap analysis + evidence-based implementation plan ONLY.
> No source/migration/permission/API/UI change was made. No migration executed. Nothing committed.
> This report is evidence; it authorizes nothing.

---

## 0. State baseline (proves the audit altered nothing)

| Item | Value |
|---|---|
| Branch | `feat/vendor-portal-ui` |
| HEAD | `f89b3ad` — docs(handover): record ALL owner rulings 2026-12-03 + NEXT_SCOPE_PACKAGE |
| Working tree | 12 modified + 44 untracked (pre-existing owner/parallel-track work — NOT touched) |
| DB | local :5433 (dev), RLS policies present on transport tables |
| Backend | running :3000, health 200 |
| **Audit mutations** | **NONE.** No code, no migration run, no permission change, no commit during this audit |

**Pre-existing interrupted work (recorded, NOT continued — was before this audit's start):** migration `0029_design_permission_seed.sql` applied to local dev DB + `test/design-permissions.e2e-spec.ts` created, both uncommitted, from the just-interrupted Design Seed build. These are disclosed as prior-session state, not audit output; they remain uncommitted and are not part of this read-only audit's deliverable.

---

## 1. Transport ecosystem — current state (evidence-verified)

### 1.1 Backend module (`03_SOURCE_CODE/backend/src/modules/transport/`)
- **Registered** in `app.module.ts:112`. Routes all `@RequireScope('client')`, **no `@RequirePermission`**:
  - `POST /transport/locations` — GPS fix upsert (driver_locations, ON CONFLICT driver_id).
  - `GET  /transport/locations` — every driver's latest fix + `stale` flag.
  - `GET  /transport/drivers` — school driver registry.
- **Enforcement:** client-scoped only. `report()` accepts a **body-supplied `driverId`** and verifies it belongs to the caller's school (`WHERE id=$1 AND client_id=$2`). A driver *device* has NO scoped identity — the documented follow-up ("driver ROLE + device tokens so only the driver's own device can post its fix") is **NOT built**.

### 1.2 Migration `0026_transport_gps.sql` — **UNCOMMITTED** (untracked)
- Creates `transport_drivers(id, client_id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled, created_at, updated_at)` + `driver_locations`.
- **`transport_drivers` has NO `user_id` / `route_id` / `vehicle_id`** — the driver→user identity link, and structured route/vehicle binding, are **NOT built**.
- RLS policies present on `transport_drivers` + `driver_locations` (2 policies) — second line of defense.

### 1.3 Driver role + permissions
- **`driver` role EXISTS** in `roles` (is_system=true) — seeded.
- **0 permission grants** — the driver role has NO permission keys (`role_permissions` count = 0).
- No `transport.driver.*` permission keys exist in `permissions`.

### 1.4 Driver mobile app (`03_SOURCE_CODE/mobile/lib/driver/`)
- **EXISTS** — faithful Flutter port of `driver_app_prototype.html` (`driver_app.dart`, `driver_screens.dart`, `driver_data.dart`) + `dashboards/driver_dashboard.dart`. Registered in `role_router.dart:105` (`case 'driver'`).
- **Disposition:** Notifications **LIVE** (`GET /notifications` + `POST /:id/read`). **HONEST-BLOCKED**: live GPS movement (B3 — no legal/privacy approval), trip submit (nothing persisted), route assignment/registry (driver linkage not built), boarding actions. Design stubs for GPS chip/settings.
- Prototype spec (`README_Driver.md`): Driver = School Staff transport sub-role (PRS §14.13, C23/C28/C35), **assigned route only**, guardian contact masked, license restricted.

### 1.5 Principal app transport (`03_SOURCE_CODE/mobile/lib/principal/principal_transport_flows.dart`)
- **SAMPLE / local-demo** (honest-blocked): "registry stays sample", "Route assignment is a local demo action", "Trip list is sample", "Student list is sample", GPS is a **mock card** (deterministic, no google_maps dep).

### 1.6 GPS / release scope (C75 + D-018 + B3)
- **C75 (Master PRS §3.11/§7.1, line 355):** "Phase 2 is expansion: ... bus tracking and live GPS ..." — formal PRS still lists bus tracking/live GPS as **Phase 2**.
- **D-018 (owner, 22 Nov 2026, CHANGE_LOG line 7):** "bus tracking and live GPS moved from Phase 2 to **Phase 1**, amending C75. Parent Live Bus Tracking + Bus Notifications now Phase 1 in-scope. Formal Master PRS C75 update **pending PRS §26 change control**; SOW amendment (C74) flagged."
- **B3 blocker (FOUR_DAY_BLOCKERS.md:10):** "Live GPS / background location — C75 privacy NOT approved — **Stay disabled** — C75 legal/privacy approval" pending.
- **Verdict:** release-scope change (D-018) is recorded but the **legal/privacy approval for live GPS is still NOT granted (B3)** → live GPS tracking stays disabled/mock. The formal PRS C75 text is not yet updated.

---

## 2. Accountant Mobile — current state (evidence-verified)

### 2.1 **CONTRADICTION — approved PRS makes Accountant WEB-ONLY**
- **C15 (PRS line 151):** "Accountant / Billing Clerk: **web only**."
- **C73 (PRS line 353):** "Accountant / Billing Clerk: **web only** ... The backend enforces it."
- **Permission matrix (05_USER_ROLES_PERMISSIONS.md:61,72):** "Designer, Accountant | **Web**"; "accountants **web only**."
- **bp21 role spec (11_accountant.md §17.6):** "APPROVED RULE: Accountant / Billing Clerk is a **web-only** role." "The role **cannot** ... **Use mobile app**."
- **⟹ "Accountant Mobile" conflicts with the approved PRS (C15/C73).** Per AGENTS.md §1 (conflict → stop, locate resolution, report, do not invent) this is a **reported contradiction, not implementable as mobile.** The correct surface is the **WEB console**.

### 2.2 Backend finance support
- Finance module exists: `POST/GET /finance/clients/:clientId/invoices`, `POST /finance/invoices/:id/initiate-payment`, `GET /finance/client/invoices`, `POST /finance/client/payments/initiate`, `POST /finance/webhooks/razorpay`, `settlement/*` (ledger, withdrawal, decide), `expenses`, `periods/:period/close|adjust|reconcile`, `GET /finance/profit`.
- Guards: `@RequireScope('vendor')`/`('client')` — **no `@RequirePermission`** on the finance routes; permission keys used = `billing.view` + `receipt.confirm` only.
- **No `accountant` role** in `roles` (only `auditor_list/auditor_no/auditor_ok`).
- Accountant web console **EXISTS** (`staff_accountant_console.html`, 410 KB).

---

## 3. Implementation-readiness matrix

| Feature | Ready? | Gate / blocker |
|---|---|---|
| **Transport — backend registry** | ✅ built (module + migration 0026 uncommitted) | 0026 uncommitted → needs commit as part of authorized build |
| **Transport — driver identity link** (`transport_drivers.user_id`) | ❌ NOT built | additive column; needs owner-authorized build |
| **Transport — route/vehicle binding endpoints** | ❌ NOT built | no route/vehicle entity; bind on existing `route`/`vehicle` text cols |
| **Transport — driver role permissions** | ❌ NOT built | `driver` role has 0 grants; seed `transport.driver.*` |
| **Transport — RBAC/ABAC (driver self-scope)** | ❌ NOT built | `report()` is client-scoped, body-supplied driverId; needs server-resolved own-driver |
| **Transport — audit history** | ❌ NOT built | no driver-action audit |
| **Driver Mobile app** | ⚠️ port exists | LIVE only for notifications; GPS/trip/route honest-blocked (B3) |
| **Live GPS tracking** | ❌ DISABLED | **B3** legal/privacy approval NOT granted (C75) — stays disabled/mock |
| **Bus manifest endpoint** | ✅ built | `GET /api/staff/bus-manifest/:routeId` (read-only) |
| **Accountant Mobile** | ❌ **CONTRADICTS PRS** | **C15/C73: Accountant is web-only; cannot use mobile app** |
| **Accountant Web console** | ✅ exists | `staff_accountant_console.html` (web-only path is the correct surface) |
| **Accountant backend role** | ❌ NOT built | no `accountant` role; finance routes scope-guarded only |

---

## 4. Dependencies (evidence-based)

**Transport Driver Linkage (backend):**
1. `transport_drivers.user_id` additive column (identity link) → prerequisite for server-resolved own-driver.
2. Driver role permission seed (`transport.driver.view_own`, `transport.fix.report`) → prerequisite for RBAC.
3. `report()` refactor to server-resolve the caller's own driver (drop body-supplied driverId for driver role; keep school path) → requires 1.
4. Route/vehicle binding (PATCH, school-scoped) → requires existing `route`/`vehicle` cols (present).
5. Audit hook on driver actions.
6. Migration 0026 commit (uncommitted) → must land before the identity migration.
- **Externally gated:** driver mobile app (B3 GPS privacy), live GPS activation (B3), Accountant Mobile (PRS web-only contradiction).

**Accountant:**
- Web console (exists) is the correct surface; a mobile build is blocked by the approved C15/C73 web-only rule. Backend finance routes would need `@RequirePermission` + an `accountant` role seed before an accountant can be permissioned (currently scope-only).

---

## 5. Evidence-based implementation plan (READY TO EXECUTE IF/WHEN AUTHORIZED — NOT EXECUTED)

### 5.1 Transport Driver Linkage (backend only) — mirrors NEXT_SCOPE_PACKAGE §5
1. Additive migration: `transport_drivers.user_id UUID REFERENCES users(id)` (nullable, unique) + seed `transport.driver.view_own`/`transport.fix.report` + grant to `driver` role.
2. `PATCH /transport/drivers/:id` (school-admin) — bind route/vehicle (school-scoped; C22 no cross-campus).
3. Refactor `report()`/`locations()`/`drivers()` to server-resolve the caller's own driver for the `driver` role (empty-not-leak; never body-supplied id for driver).
4. Audit driver actions (bind, fix report) into `audit_events`.
5. Tests: authorized/unauthorized/own-driver-only/isolation. TDD (RED first).
6. Commit migration 0026 (uncommitted) + the identity migration + the module changes as one coherent, reviewed change set.

### 5.2 Accountant — recommended path (NOT a mobile build)
- Implement the **Accountant as a WEB console** (existing `staff_accountant_console.html` surface), per C15/C73.
- Add an `accountant` role seed + `billing.*`/`finance.*` permission grants, and add `@RequirePermission` to the finance routes (currently scope-only) so an accountant is permissioned, not just scoped.
- **Report the C15/C73 vs "Accountant Mobile" contradiction to the owner** — do not build a mobile accountant under the current PRS.

---

## 6. Contradictions / blockers to escalate (owner decision required)

1. **Accountant Mobile ⟷ C15/C73 (web-only).** Approved PRS says the Accountant cannot use a mobile app. Recommend the web-console path; the "Accountant Mobile" scope item needs a PRS change or an explicit owner override decision.
2. **Live GPS ⟷ B3.** D-018 moved bus tracking/live GPS to Phase 1 scope, but the **legal/privacy approval is still NOT granted** (B3). Live GPS stays disabled until that approval. Formal PRS C75 update pending §26 change control.
3. **Transport driver identity ⟷ NOT built.** The documented follow-up (driver role + device tokens, own-driver posting) is absent; `transport_drivers.user_id` missing; driver role has 0 permissions.
4. **Migration 0026 + transport/design modules are UNCOMMITTED** (untracked) — the transport backend exists only in the working tree, not in git history.

---

## 7. Audit non-alteration statement

This audit performed only read operations (file reads, source inspection, `information_schema`/RLS/policy probes, git status/log). No source, migration, permission, API, UI or config change; no migration executed; nothing staged/committed. All pre-existing modified + untracked files (12 + 44) remain untouched by this audit.
