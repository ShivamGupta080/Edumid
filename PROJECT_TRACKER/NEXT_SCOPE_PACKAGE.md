# EDUMID — OWNER RULINGS & NEXT-SCOPE PACKAGE (2026-12-03)

> **Branch:** `feat/vendor-portal-ui` · **Rulings recorded:** R-1, R-2, R-3, R-4, B2, B5 + Future Scope (Accountant Mobile, Driver Linkage, Design Seed).
> **Execution gate (owner, verbatim):** "These rulings are recorded as owner decisions. They do NOT independently authorize implementation. Keep the project frozen until I explicitly authorize the next implementation scope. Before implementation, provide: exact task list, dependencies, migration impact, permission/security impact, test and acceptance criteria."
> **This package = the pre-implementation evidence set.** No code was changed. Everything below is audit/read-only evidence + prepared recommendations.

---

## 1. R-2 — Delegation security-condition audit (migration 0012 + ABAC guard)

**Owner ruling:** OPTION (b) — approve the existing `delegations` table (migration 0012) as the data model, subject to security conditions. Audit schema + ABAC guard; if any condition cannot be satisfied → **report and honest-block that part.**

**Actual schema (migration 0012, lines 74-84):**
`delegations(id UUID PK, principal_id UUID→users, delegate_id UUID→users, authority VARCHAR(60), client_id UUID→clients, is_active BOOL DEFAULT TRUE, granted_at TIMESTAMPTZ, revoked_at TIMESTAMPTZ, CHECK(principal_id<>delegate_id))`

**Guard (abac.service.ts `hasDelegation`):** `WHERE delegate_id=$1 AND authority=$2 AND is_active=TRUE AND revoked_at IS NULL AND ($3 IS NULL OR client_id=$3 OR client_id IS NULL)` — runs for non-native roles at `school-proof.controller.ts:57` `@Abac({delegated:'proof.approve'})`, AFTER `@RequirePermission('proof.approve')` + `@RequireScope('client')`.

**9-condition audit result:**

| # | Owner condition | Status | Evidence |
|---|---|---|---|
| 1 | `delegate_id` + `delegator_id` | ⚠️ PARTIAL | `delegate_id` ✓. Delegator is modeled as **`principal_id`** (semantic match; naming differs from `delegator_id` — optional additive rename for clarity) |
| 2 | Time-boxed | ❌ **NOT MET** | **No `expires_at` column.** Guard checks `is_active`+`revoked_at` only — a never-revoked delegation is valid forever |
| 3 | Client-scoped | ✅ MET | `client_id` + guard `client_id=$3 OR client_id IS NULL` |
| 4 | Complete audit history | ⚠️ PARTIAL | Sign-off is append-only audited (controller comment), but delegation **grant/revoke** audit trail is NOT built (no grant/revoke endpoints exist) |
| 5 | Explicit grant/revoke lifecycle | ❌ **NOT MET (API)** | Table has `is_active`/`revoked_at`, but **NO controller route** grants or revokes a delegation — the lifecycle is not exposed |
| 6 | Delegated authority never exceeds delegator's | ❌ **NOT MET** | Guard re-verifies the delegate's row but **never re-verifies `principal_id` (delegator) still natively holds the authority** — a stale delegation survives the delegator's own permission loss |
| 7 | Expiry/revocation immediately invalidates | ⚠️ PARTIAL | Revocation ✓ (`revoked_at IS NULL`). **Expiry ❌** — no `expires_at`, so expiry cannot be enforced |
| 8 | Proof sign-off enforces at backend authz level | ✅ MET | `@Abac({delegated:'proof.approve'})` on the route (backend, not client) |
| 9 | No unrestricted permission bypass | ✅ MET | `authority` is a specific key (`proof.approve`); no wildcard `*` |

**Honest-block (per owner rule):** conditions **2 (time-boxing), 5 (grant/revoke API), 6 (delegator-authority re-check), 7 (expiry enforcement)** are NOT satisfiable today → the delegated sign-off path stays **honest-blocked** until the next-scope implementation adds:
- additive migration `expires_at TIMESTAMPTZ` + guard `AND (expires_at IS NULL OR expires_at > now())`
- grant (`POST /school/delegations`) + revoke (`POST /school/delegations/:id/revoke`) endpoints + audit hooks
- guard hardening: on activation, re-verify `principal_id` still natively holds `proof.approve`
- tests for authorized + unauthorized + expiry + revoke + delegator-lapse cases
- optional rename `principal_id`→`delegator_id` (additive, reversible)

---

## 2. R-3 — Razorpay webhook correlation — EVIDENCE-BASED RECOMMENDATION

**Owner ruling:** DEFER (do not guess). Inspect payload, payment-link response, stored identifiers, service implementation → prepare an evidence-based recommendation.

**Evidence (source-verified):**
- `public.service.ts:156-198` — payment-link creation stores `gatewayRef = link.id` (**`plink_...`**) and inserts `payments(gateway_ref = plink_...)`.
- `finance.service.ts:154` — webhook reads `event.payload.payment.entity.id` (**`pay_...`**) and looks up `payments WHERE gateway_ref = $1` with that pay_ id.
- `finance.webhook.spec.ts:83-109` — test asserts a `payment_link.paid` with a link id that has no matching intent → flagged `NO_PAYMENT_INTENT`, **never Successful** (C87 safe side).

**Root cause (evidence-backed):** the webhook correlates `payment.entity.id` (`pay_...`) against `gateway_ref`, but `gateway_ref` holds the **payment LINK** id (`plink_...`). Different identifier spaces → no match → `NO_PAYMENT_INTENT`. Not a bug in the safe-side logic (never fabricates Successful); it is an **incomplete correlation**.

**Recommendation (for owner review — NO code change, no migration, no live activation):**
Match BOTH identifier spaces in the webhook: if `payload.payment.entity.id` does not match, also match `payload.payment_link.entity.id` (present in Razorpay `payment_link.paid`/`paid` events) against `gateway_ref`. This completes the loop with **no migration** (gateway_ref already holds the plink id; the event already carries it) and stays on the C87 safe side (still never marks Successful without a verified gateway event). Fallback option (only if the event lacks a payment_link entity): correlate on `notes.order_ref` (set at link creation).

---

## 3. R-4 — Reprint approver conflict — CONFLICT-RESOLUTION PROPOSAL

**Owner ruling:** DEFER — keep honest-blocked; do NOT modify PRS or backend approver rules; prepare a clear conflict-resolution proposal.

**Conflict:** C25 (prototype/PRS: Student → Teacher → Principal final approval) vs C38/C57 (backend `reprint.service.ts` `isApprover` = `super_admin`/`main_vendor`/`vendor_admin`/`sub_vendor`/`production_manager` — `school_admin`/Principal NOT an approver; raises + observes only).

**Proposal (two clean options for owner to pick on the next scope — NO change now):**
- **Option A (C38/C57 wins — vendor/SuperAdmin approver):** keep the backend as-is; Principal approve/reject stays honest-blocked; the Principal sees reprint requests as raise + observe only. No PRS change. Lowest risk.
- **Option B (C25 wins — Principal final approval):** amend `isApprover` to include `school_admin` (backend change) + PRS change-control note + re-test reprint.service (22 tests) + re-verify the reprint screens' approve/reject become LIVE for Principal. Higher change surface (PRS + code).
- **Option C (hybrid):** vendor approves production-facing steps; Principal approves the school-final step (two-stage). Highest complexity; needs a workflow redesign — not recommended unless the owner explicitly wants it.

---

## 4. Design Seed — AUDIT (authorized, additive seeding only)

**Owner ruling:** AUTHORIZE additive permission seeding + role grants. Before: inspect actual design endpoints + permission checks; confirm Designer/PrePress/Production Designer role scopes; preserve vendor/client isolation; do not widen existing access; add tests for authorized + unauthorized; no unrestricted access or speculative workflow changes.

**Audit (source-verified):**
- All design endpoints are `@RequirePermission('design.*')` **AND** `@RequireScope('vendor')` / `('client')` (design.controller.ts:29-71 — `design.create`, `design.list`, `design.instance.create`, `design.instance.proof.generate`, `design.proof.lock`, `design.batch.create`, `design.batch.release`, etc.).
- **0 `design.*` permission KEYS seeded** in live DB (verified — `design.*` appears only as a capability string in migration 0014, not as permission rows); **0 role grants**.
- **KEY CONSTRAINT:** the scope guard is vendor/client-scoped. Seeding `design.*` permissions to the designer/prepress/production_designer roles is necessary but **NOT sufficient** — those roles must also resolve a **vendor/client scope** (be vendor-associated) or the ScopeGuard rejects even with the permission granted.

**Seed plan (additive, for next-scope implementation — NOT done):**
1. INSERT the `design.*` permission keys (from the controller's `@RequirePermission` list) into `permissions` (`ON CONFLICT DO NOTHING`).
2. Grant them to `designer`/`prepress`/`production_designer` roles via `role_permissions` (`ON CONFLICT DO NOTHING`).
3. **Confirm the role-scope association** for the three roles (vendor_id/client_id linkage) — if a role has no vendor/client claim, seed the linkage per the role's vendor, or honest-block that role (do NOT relax the scope guard).
4. Tests: each seeded endpoint returns 200 for an authorized designer + 403 for an unauthorized role (e.g. school_admin) — preserving isolation.

---

## 5. Driver Linkage — BACKEND TASK LIST (authorized; no mobile app, no live GPS)

**Owner ruling:** AUTHORIZE backend build only (driver registry, client-scoped driver identity, route + vehicle binding endpoints, RBAC/ABAC enforcement, audit history, tests + migration if required). **Do NOT authorize** driver mobile app or live GPS tracking.

**Current state (source-verified):** migration 0026 created `transport_drivers` (registry: id, client_id, name, vehicle, driver_code) + `driver_locations` (GPS fixes). Header: "No driver role exists in the backend yet ... a driver device will post under its school's client context. Documented follow-up (driver role + device tokens)." All transport routes `@RequireScope('client')`. **No `driver` role key exists.**

**Exact task list (for next-scope authorization):**

| # | Task | Dependency | Migration? | Permission/security impact | Test/acceptance |
|---|---|---|---|---|---|
| 1 | Add `driver` role key + driver-scoped permissions (`transport.driver.view-own`, `transport.fix.report`) | roles/permissions tables | additive seed (role + role_permissions) | new role, unit-scoped (own school only); no cross-school | role resolves; 403 for non-driver |
| 2 | **Client-scoped driver identity:** link a `users` account (role=`driver`) to a `transport_drivers` row (e.g. `users.driver_id` or `transport_drivers.user_id`) | task 1 | additive column | driver resolves their OWN school/route only — never another's | driver with no link → 403; linked → own school |
| 3 | **Route + vehicle binding endpoints:** bind driver→route + driver→vehicle (GET own, PATCH bind by school admin) | task 2 | additive columns (route_id/vehicle_id on driver row) | school admin binds within own campus (C22 no cross-campus) | bind/unbind; isolation test |
| 4 | **RBAC/ABAC enforcement:** driver endpoints resolve the caller's own registry row (server-resolved, not body) | task 2-3 | none | replaces the client-scoped fallback for driver device; no permission bypass | driver posts fix → lands on OWN driver_id; cannot spoof another's |
| 5 | **Audit history:** driver actions (fix report, bind/unbind) append-only audited | task 2-3 | none | auditable trail | audit_events row per action |
| 6 | **Tests + migration:** jest for tasks 1-5 + `flutter analyze` unaffected (mobile NOT touched) | 1-5 | per above | — | jest green; no mobile change |

**Explicitly EXCLUDED:** driver mobile app (any Flutter change), live GPS tracking (C75 privacy unapproved — the map/fix-poll stays B3 honest-blocked), any cross-school read.

---

## 6. R-1 / B2 / B5 / Accountant — recorded rulings (no action needed)

- **R-1 CONFIRMED:** self-service attendance (Teacher + Principal mark/correct/save directly); Auditor role exercised by higher authorities (Principal/SP/Coordinator/VP/Owner); student-level attendance report downloadable in PDF. **Frozen.**
- **B2 (b) KEEP CONFIGURABLE:** baseline preserved (15 min access / 365-day school refresh / inactivity never logs out school roles); idle/absolute/concurrent stay configurable; no new hardcoded limits. D-014 open.
- **B5 (b) DEFER:** no school direct-checkout implementation; no reuse of `/public/checkout` for school orders; no `client_orders` until explicit approval.
- **Accountant Mobile DEFER:** prototype must be designed + approved before any mobile implementation.

---

## Non-finality
All rulings are recorded as owner decisions. Implementation remains FROZEN until the owner explicitly authorizes the next implementation scope. This package is the evidence set; the authorized task lists (§4 seed, §5 driver linkage) and recommendations (§2, §3) are ready to execute on that explicit authorization.
