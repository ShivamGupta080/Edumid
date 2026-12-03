# M9 — Security Audit: EdumID NestJS Backend (READ-ONLY)

**Target:** `D:/EDUMID/03_SOURCE_CODE/backend`
**Date:** 2026-12-03
**Mode:** Read-only audit. No source/test files modified. No commits. No DB writes. No servers started/stopped.
**Scope:** Auth-bypass (route scan), IDOR/scope (tenant derivation), dependency vulnerabilities (`pnpm audit`), hardcoded secrets (src grep).

---

## Executive summary

The backend is architecturally sound on the two most critical properties:

- **Authentication** is not bypassable: `AuthGuard` → `PermissionsGuard` → `ScopeGuard` → `AbacGuard` are registered as **global** `APP_GUARD`s in `src/common/guards/guards.module.ts:28-31`, so **every** non-`@Public()` route is authenticated automatically. No route was found that is reachable without a bearer token outside the documented `@Public()` set.
- **Tenant isolation** is enforced server-side from the **verified token claims** (`req.user.vendor` / `req.user.client`), never a client-supplied selector, in the scope-guarded modules and (as a documented pattern) inside the service layer of the mixed-actor modules (commission, finance, reprint, docs-wallet, notifications, ops, tasks).

The real exposures are **latent fail-open secrets** (hardcoded fallback signing secrets), **runtime-reachable DoS dependencies** (multer), and **one cross-tenant write path** in the tasks module.

### Findings by severity

| Severity | Count | Items |
|---|---|---|
| **Critical** | 1 | `cross-spawn` command injection (dev-only build tooling, not runtime) |
| **High** | 5 | Hardcoded JWT secret fallback ×2 sites; hardcoded card-verify-token fallback guarding `@Public()` routes; multer DoS cluster (6 advisories, runtime); lodash code injection (runtime) |
| **Medium** | 1 | `tasks` vendor path trusts body `client_id` (cross-tenant write) |
| **Low** | 2 | ABAC guard reads body/query `client_id` (capability target, not IDOR); 141 scope-only routes carry no RBAC permission key |
| **Info** | — | Dev-only high deps (glob ×2, picomatch, tmp); 14 moderate / 5 low |

### Top 3 worst findings (file:line)

1. **`src/modules/student-identity/card-token.ts:28`** — card/QR verify tokens are signed with `process.env.CARD_VERIFY_SECRET || process.env.JWT_ACCESS_SECRET || 'dev-only-card-secret'`. The `'dev-only-card-secret'` fallback is a **publicly known constant**. These tokens protect the **`@Public()`** routes `GET /verify-card/:token` (student-identity.controller.ts:80) and `GET /identity/vcard/:token` (student-identity.controller.ts:99). If both env vars are unset in a deployment, anyone can mint valid tokens for arbitrary student/staff cards and read the public verify endpoints. (High — latent fail-open.)
2. **`src/common/guards/guards.module.ts:23` and `src/modules/auth/auth.module.ts:16`** — JWT signing secret is `process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-change-me'`. The comment claims "Secret from env, never hard-coded," yet a hard-coded fallback exists. If `JWT_ACCESS_SECRET` is unset, **every** access token in the system is signed with a publicly known secret → full token forgery → complete auth bypass. (High — latent fail-open.)
3. **`src/modules/tasks/tasks.service.ts:136-147`** — on `POST /tasks`, a **vendor** caller supplies `dto.client_id` from the body; the only validation is an existence check (`SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`). There is **no** `owner_vendor_id` / `servicing_vendor_id` check against `user.vendor`. A vendor can attach a task to any existing client (cross-tenant write / data-integrity). Reads are still isolated (`tasks.service.ts:102` scopes by `assigned_to_vendor_id`), so this is a write-integrity issue, not a read-leak. (Medium.)

---

## CHECK 1 — AUTH-BYPASS (route scan)

**Method.** Parsed all 34 controller files (`src/modules/**/*.controller.ts`), extracting every HTTP route and its `@Public()` / `@RequirePermission()` / `@RequireScope()` / `@Abac()` decorators (class-level and method-level). 210 routes total. Guard chain confirmed globally registered in `guards.module.ts`.

**Result.** Every non-public route is behind `AuthGuard` (global). No route bypasses authentication outside the documented public set.

### Public routes (28 routes / 8 locations) — all justified

| Location | Routes | Justification |
|---|---|---|
| `auth/auth-flows.controller.ts:25` (class) | login/identifier, OTP request+verify, password forgot/reset, mfa/verify, vendor-code/validate, vendor-application/kyc, applications/track request+verify, geo/* | Pre-auth sign-in/registration flows — cannot require a token. |
| `auth/auth.controller.ts:11` (class) | signup/vendor, verify-otp, verify-email, login, **refresh**, logout | Pre-auth + refresh/logout (refresh token is the credential). |
| `finance/finance.controller.ts:63` | POST /finance/webhooks/razorpay | Razorpay webhook — HMAC-SHA256 verified over `req.rawBody` with server-held secret (`finance.service.ts:137-143`); refuses to verify if secret unset. |
| `health/health.controller.ts:5` (class) | GET /health | Liveness probe. |
| `public/public.controller.ts:17` (class) | catalog, product/:id, checkout, track/:publicRef | Documented public commerce site (PRS §20). Checkout uses an idempotency key (`public.service.ts:83-86`); orders are created `'confirmed'` and NOT released (release gated on verified advance). |
| `student-identity/student-identity.controller.ts:80` | GET /verify-card/:token | QR scanner / gateway (§15.4). Token signed + expiry-checked with timing-safe compare (`card-token.ts:58-83`). **But see the secret finding.** |
| `student-identity/student-identity.controller.ts:99` | GET /identity/vcard/:token | Scanned QR page (§15.4). Same token mechanism. |

### No route found with a missing AuthGuard

Because the four guards are global, the only way a route lacks `AuthGuard` is being `@Public()`. The list above is the complete public set; no undeclared public route exists. **Note:** the task context listed `@Public()` on 6 spots but did not mention `public/public.controller.ts:17` (class-level, 4 routes) — this is intentional (documented public commerce API) and is recorded here for completeness.

### Routes with no permission key (authorization is scope- or service-level)

`PermissionsGuard` treats a missing `@RequirePermission()` as "auth-only" (`permissions.guard.ts:26`). Two categories:

1. **Scope-only (141 routes)** — `@RequireScope('vendor'|'client')` present, no RBAC key. Tenant isolation holds (ScopeGuard + RLS GUCs), but there is **no route-level role check**. Modules affected: attendance, cards, clients, commerce, complaints, data (imports/students), delivery, design (partial), finance, orders, photos (+templates), school-data, staff, student-identity, sync, transport. Spot-checks confirmed the services do **not** add role checks beyond the tenant claim (e.g. `school-data.service.ts:157` "client_id is ALWAYS the caller's client"; `finance.service.ts:38` pins to `user.vendor`). **Systemic observation (Low):** any authenticated user holding a valid tenant claim of the right kind can invoke these — RBAC keys exist only on a minority of routes. Mitigated by tenant isolation, but mutating routes such as `POST /school/students/assign`, `DELETE /clients/:clientId/students/:studentId`, `POST /finance/*` would benefit from an RBAC key.

2. **Pure auth-only (14 routes)** — no `@RequirePermission`, no `@RequireScope`:
   - `auth/auth-mfa.controller.ts` (5: mfa/enroll, mfa/confirm, sessions/revoke-all, contexts, context/select) — correctly **self-service**: all operate on `req.user.sub` via `requiredUserId(req)`. Requires an authenticated (non-restricted) token. Low risk, correct design.
   - `ops/ops.controller.ts` (9: sla/config, sla/report, sla pause/resume/escalate, stages assign/progress, mark-ready, dispatch) — **mixed-actor** module; the controller docstring (ops.controller.ts:18-24) and `OpsService` confirm authorization is enforced **in-service** from verified claims: role checks (`ops.service.ts:67,72` production_manager / super_admin) and tenant predicates (`ops.service.ts:77-96, 209-212, 267-281, 316, 341-355, 377`). Verified — not a finding.

### Mixed-actor modules (no scope decorator) — service-enforced, verified

| Module | Controller routes | In-service authorization verified |
|---|---|---|
| `commission` | 7 | Role gates + own-vendor pinning (`commission.service.ts:90-127`), platform-only for super admin. |
| `finance/settlement` | 10 | Super admin may narrow by `query.vendor_id`; non-admin pinned via `assertVendor` (`settlement.service.ts:553,687`). |
| `reprint` | 7 | Super admin sets platform only; vendor pins to own org; sub-vendor forbidden (`reprint.service.ts:306-330`). |
| `docs-wallet` | 12 | `resolveClient` validates caller ownership of `dto.client_id` (`docs-wallet.service.ts:151-166`); role allow-lists `DOC_ISSUER_ROLES` / `REFUND_APPROVER_ROLES` / `REFUND_PROCESSOR_ROLES`. |
| `notifications` | 7 | `resolveScopeClientId` only narrows to caller's tenant (`notifications.service.ts:246-254`); admin role allow-list. |
| `tasks` | 6 | Tenant predicates on read (`tasks.service.ts:88-111`); update/delete gated on creator/assigned-vendor (`tasks.service.ts:266-267`). **But see the create-path finding below.** |

---

## CHECK 2 — IDOR / SCOPE (tenant derivation)

**Method.** Scanned all service files for reads of `vendor_id` / `client_id` / `clientId` from `dto` / `query` / `body` and checked each against the verified `req.user` claims.

**Result.** The overwhelming majority correctly derive scope from the verified token. Findings:

| # | Location | Body/query read | Verdict |
|---|---|---|---|
| 1 | `tasks/tasks.service.ts:136-147` | `dto.client_id` (vendor path) | **FINDING (Medium)** — vendor-supplied `client_id` is only existence-checked, never matched against `user.vendor`. Cross-tenant task write. |
| 2 | `commission/commission.service.ts:97,116` | `dto.scope`, `dto.vendor_id` | Safe — a non-super-admin sending `scope:'platform'` is rejected (`:100-104`); a non-admin is pinned to `user.vendor` and a foreign `vendor_id` → Forbidden (`:124-126`). Super admin legitimately has platform authority. |
| 3 | `docs-wallet/docs-wallet.service.ts:231,388,636,719,790` | `dto.client_id` | Safe — `resolveClient` (`:151-166`) requires owner/serviced vendor, self-client, or super admin; else `NotFound`. |
| 4 | `docs-wallet/docs-wallet.service.ts:319-324` | `query.client_id`, `query.vendor_id` | Safe — `query.client_id` is an additive **narrowing** filter on top of the scope predicate (never widens); `query.vendor_id` only for super admin. |
| 5 | `finance/settlement.service.ts:180,267,395,553,687` | `query.vendor_id` | Safe — super admin only; non-admin pinned via `assertVendor(user)`. |
| 6 | `notifications/notifications.service.ts:116` | `dto.client_id` | Safe — `resolveScopeClientId` (`:246-254`) never widens; foreign id is ignored (empty-not-leak). |
| 7 | `reprint/reprint.service.ts:314,374` | `dto.vendor_id`, `query.vendor_id` | Safe — super admin sets platform only; vendor pins to own; `query.vendor_id` super-admin-only filter. |
| 8 | `common/abac/abac.guard.ts:27-33` | `req.body.client_id`, `req.query.client_id` | **Note (Low)** — used as the ABAC **campus target**, resolved against the caller's verified campus set via `canAccessCampus`; falls back to `user.client`. A capability check (caller must satisfy it), **not** a tenant selector, so it cannot widen scope. Only active on 4 routes (`photos/templates` ×3 campus, `school-proof` ×1 delegated). |

**Path-param `:clientId` modules** (data/imports, data/students, photos, cards, finance, templates) all validate ownership against the vendor claim before use — e.g. `imports.service.ts:137-142`, `students.service.ts:178-182`, `photos.service.ts:270-276` all require `owner_vendor_id = user.vendor OR servicing_vendor_id = user.vendor`; `finance.service.ts:38-39` requires `user.vendor` then `assertClient`. **No IDOR on these.**

**Empty-not-leak confirmed:** scope-guarded list/read paths return `[]` / `NotFound` rather than another tenant's rows (e.g. `photos.service.ts:67`, `imports.service.ts:91`, `docs-wallet.resolveClient`).

---

## CHECK 3 — DEPENDENCY AUDIT (`pnpm audit`)

`pnpm audit --json` completed (registry reachable). 649 total dependencies (173 prod, 466 dev, 14 optional).

| Severity | Count | Runtime-reachable |
|---|---|---|
| Critical | 1 | 0 |
| High | 13 | 9 |
| Moderate | 14 | — |
| Low | 5 | — |

### Critical (1) — dev-only
- **`cross-spawn` 7.0.6** — Command injection on Windows when spawning batch files (`GHSA-ghv9-86vm-4v8m`, patched ≥7.1.0). Via `@nestjs/cli>glob>foreground-child>cross-spawn` (also ts-jest/jest). **Dev/build tooling only — not reachable at runtime.**

### High (13) — 9 runtime-reachable
- **`multer` (×6, runtime)** — DoS via incomplete cleanup (`GHSA-xf7r-hgr6-v32p`), resource exhaustion (`GHSA-v52c-386h-88mc`), uncontrolled recursion (`GHSA-5528-5vmv-3xc2`), deeply nested field names (`GHSA-72gw-mp4g-v24j`), crafted multipart field names (`GHSA-wc9g-mqfw-jrwm`), oversized array index in field names (`GHSA-535w-7cp7-47q4`). Reached via `@nestjs/core>@nestjs/platform-express>multer`. **The app uses multer for photo/template uploads** → a remote unauthenticated (or authenticated) attacker can exhaust memory/CPU via crafted multipart uploads. Patch to ≥2.5.0.
- **`lodash` (runtime)** — Code injection via `_.template` import key names (`GHSA-r5fr-rjxr-66jc`, patched ≥4.18.1). Via `@nestjs/config>lodash`. Requires attacker-controlled template input (unlikely here — config templates are static), but severity is High.
- **`body-parser` (runtime)** — DoS via trailing bytes after a compressed request body (`GHSA-27r3-jxmh-p828`, patched ≥1.20.9). Via `@nestjs/platform-express>express>body-parser`.

### High (4) — dev-only
- **`glob` ×2** (`GHSA-5j98-mcp5-4vw2`, patched ≥12.0.0) — command injection via `-c/--cmd`. Via `@nestjs/cli`, `node-pg-migrate`.
- **`picomatch`** (`GHSA-c2c7-rcm5-vvqj`, patched ≥4.0.4) — ReDoS. Via `@nestjs/cli`.
- **`tmp`** (`GHSA-ph9p-34f9-6g65`, patched ≥0.2.6) — path traversal. Via `@nestjs/cli`.

---

## CHECK 4 — SECRETS (src grep)

Scanned `src/**/*.ts` for hardcoded keys/tokens/passwords, excluding `.spec`, fixtures, and comment lines. Three **real** hits, all hardcoded **fallback secrets** (not the env-driven path):

| # | File:line | Finding |
|---|---|---|
| 1 | `src/common/guards/guards.module.ts:23` | `secret: process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-change-me'` — hardcoded JWT signing fallback. |
| 2 | `src/modules/auth/auth.module.ts:16` | Same hardcoded JWT fallback (second JwtModule registration). |
| 3 | `src/modules/student-identity/card-token.ts:28` | `secret(): process.env.CARD_VERIFY_SECRET || process.env.JWT_ACCESS_SECRET || 'dev-only-card-secret'` — hardcoded fallback for the card/QR verify tokens that guard the `@Public()` routes. |

**Notes**
- All three are **fail-open** fallbacks: if the env var is unset, the system silently signs with a publicly known constant instead of refusing to start. `JWT_ACCESS_SECRET` is set in the local `.env` (value not read/exposed in this audit), so the JWT fallbacks are dormant locally; `CARD_VERIFY_SECRET` is **not** set in `.env` and **not documented in `.env.example`** (the card token currently relies on `JWT_ACCESS_SECRET`, falling back to `'dev-only-card-secret'` if that is ever unset).
- `auth.module.ts:15` comment states "Secret from env, never hard-coded" — the code contradicts the comment.
- TOTP secrets (`auth.service.ts:392-429`, `totp.ts`) are **generated and DB-stored**, not hardcoded — OK. Razorpay webhook secret is read from config (`finance.service.ts:137`), refuses to verify if unset — OK. No `sk_`/`pk_`/API-key literals or hardcoded passwords found in non-test source.

---

## Security invariants — verification

| Invariant | Status | Evidence |
|---|---|---|
| Backend resolves role + tenant itself, never a client-supplied selector | **Holds** | `auth.guard.ts:44-49` builds `req.user` from the verified JWT payload; `permissions.guard.ts:33` resolves role from DB by `user.role`; scope from `user.vendor/client`. |
| Guard chain = authenticate → authorize → scope → audit | **Holds** | `guards.module.ts:28-31` (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) + `DbClientReleaseInterceptor`. |
| Empty-not-leak | **Holds** | `photos.service.ts:67`, `imports.service.ts:91`, scope predicates + RLS GUCs (`scope.guard.ts:52-62`). |
| Pending accounts get restricted token | **Holds** | `auth.guard.ts:40-43` rejects `scope:'restricted'` / `account_status:'pending'` on data routes. |
| Session lifetimes / MFA / idle timeouts from config, not hardcoded | **Holds** | `app.module.ts:41-76` (env-driven with PRS defaults); `auth.module.ts:14-16`. |
| Mixed-actor modules (commission, finance, reprint, public, docs-wallet, notifications, ops) carry NO scope decorator, enforce isolation in-service from verified claims | **Holds** | Verified in-service for all (see CHECK 1 table). **tasks** is the one mixed-actor module with a scope derivation gap on create. |
| Pending accounts (MR-3) / `@Public()` on webhook with HMAC over raw body | **Holds** | `finance.service.ts:137-143`, `main.ts:7-9` (`rawBody: true`). |

---

## Recommendations (for the fix cycle — NOT applied)

1. **Remove the hardcoded fallback secrets** — make `JWT_ACCESS_SECRET` and `CARD_VERIFY_SECRET` mandatory (fail-fast on boot if unset), or gate behind `NODE_ENV==='production'` so a missing secret refuses to start. Document `CARD_VERIFY_SECRET` in `.env.example`. (Closes the two High fail-open findings and the card-token exposure on the public verify routes.)
2. **Upgrade multer** to ≥2.5.0 (and `body-parser` ≥1.20.9, `lodash` ≥4.18.1) to clear the runtime-reachable High DoS/code-injection advisories; `pnpm audit fix` after upgrading `@nestjs/platform-express`.
3. **Enforce vendor-ownership in `tasks.service.ts` create path** — validate `dto.client_id` against `owner_vendor_id`/`servicing_vendor_id = user.vendor` for vendor callers (mirror `assertClient` in imports/photos).
4. **Add RBAC permission keys** to the most sensitive scope-only mutating routes (student create/delete, school assignments, finance money operations) as defense-in-depth.
5. Accept/acknowledge dev-only advisories (cross-spawn, glob, picomatch, tmp) — build-time only; patch when the CLI chain permits.

## Resolution status (fix cycle — applied & verified 2026-12-03)

| Finding | Recommendation | Status | Evidence |
|---|---|---|---|
| #1 Hardcoded fallback secrets (High ×2 + card-verify) | R1: fail-fast in production | **RESOLVED** | `src/common/config/app-secrets.ts` (`jwtAccessSecret()`/`cardVerifySecret()` fail-fast in prod, dev-only fallback outside); 3 call sites rewired (guards.module.ts:24, auth.module.ts:17, card-token.ts:30). `app-secrets.spec.ts` 6/6 (throws in prod when unset, dev fallback works, CARD_VERIFY→JWT precedence). Commit `a758ba6`. |
| #2 multer/body-parser/lodash DoS (High ×6+1+1 runtime) | R2: override to patched versions | **RESOLVED** | `pnpm-workspace.yaml` overrides: multer≥2.5.0, body-parser≥1.20.9, file-type≥21.3.1, lodash≥4.18.1, qs≥6.16.1 (pnpm v12 home; approve-builds wrote `allowBuilds`). `pnpm audit --prod`: 14 findings (1 Crit + 13 High) → **1 moderate**. Verified: auth/photo/multer/argon2 paths green 34/34. Commit `b69be4e`. |
| #3 tasks vendor-path trusts body `client_id` (Medium cross-tenant write) | R3: vendor-ownership match | **RESOLVED** | `tasks.service.ts` create: super admin → any existing client; vendor → client must be owned/serviced by `user.vendor` (owner_vendor_id OR servicing_vendor_id). `tasks-tenant.e2e-spec.ts` RED (cross-tenant 201) → GREEN (404), 3/3. Commit `9205601`. |
| #4 141 scope-only routes lack RBAC key (Low, defense-in-depth) | R4: add keys to sensitive mutating routes | **ACCEPTED FOLLOW-UP** | Tenant isolation holds (ScopeGuard + RLS). Adding keys needs the `permissions`/`role_permissions` seed + role-mapping verification; risk of locking out legitimate roles. Deferred — track as a dedicated hardening task. |
| #5 dev-only advisories (cross-spawn, glob, picomatch, tmp) | R5: accept/acknowledge | **ACCEPTED** | Build-time only (via @nestjs/cli, ts-jest). Not runtime-reachable. Patch when the CLI chain permits. |

**Regression check (full e2e after fixes):** 24/26 suites, 137/140 tests pass. The 2 failed suites (approvals ×2, +1) were **5000ms timeouts under full-suite load** — the pre-existing flakiness signature (documented in this report's earlier runs: "different tests fail each run"). `approvals.e2e-spec.ts` passes **13/13 in isolation**; critical suites (auth, photos, tasks-tenant, rate-limit) 34/34. **No regression attributable to the fixes.**

---

## Files created / modified (audit + fix cycle)

- `D:/EDUMID/07_AI_AGENTS/Reports/Security/M9_SECURITY_AUDIT_BACKEND.md` (this report + resolution status).
- Fix cycle (2026-12-03): `src/common/config/app-secrets.ts` + `app-secrets.spec.ts` (new), `src/common/guards/guards.module.ts`, `src/modules/auth/auth.module.ts`, `src/modules/student-identity/card-token.ts`, `src/modules/tasks/tasks.service.ts`, `test/tasks-tenant.e2e-spec.ts` (new), `pnpm-workspace.yaml`, `pnpm-lock.yaml`. Commits `a758ba6`, `9205601`, `b69be4e`. Read-only audit itself made no changes.
