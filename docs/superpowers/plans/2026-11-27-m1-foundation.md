# EdumID M1 Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the M1 Identity & Tenancy foundation — a NestJS backend with auth (sign-up, OTP/email, login, rotating refresh, MFA), role-based permissions, server-side tenant scoping, and an append-only audit trail — plus a Next.js web console that authenticates against it.

**Architecture:** NestJS modular monolith (`03_SOURCE_CODE/backend`) exposing `/api/v1`; PostgreSQL with app-layer scoping as primary defence and RLS as second line; a Next.js App Router web console (`03_SOURCE_CODE/web`) that treats the API as the only source of truth for roles/scopes. Session lifetimes/MFA policy are read from `SessionConfig` — never hard-coded (D-014/R-3 pending).

**Tech Stack:** NestJS 10, TypeScript, `@nestjs/jwt`, argon2, `class-validator`, node-pg-migrate, PostgreSQL 16, Next.js 14 (App Router), Tailwind. Package manager: **pnpm 12** (this is a NEW backend/web app — unrelated to the vue-fabric-editor pnpm-8 pin).

**Spec:** `docs/superpowers/specs/2026-11-27-m1-foundation-design.md` (folds MR-1…12 + C-1…4). M1 source specs: `07_AI_AGENTS/Reports/Phase1/M1/01…08`.

## Global Constraints (verbatim from spec / AGENTS.md)
- Backend resolves the role — never a client-supplied role selector (PRS §13.4).
- No hard-coded session lifetimes; all read from configuration (ADR-003/D-014).
- Every protected endpoint: authenticate → authorize (permission key) → scope → audit (if sensitive).
- Unauthorised collections return **empty**, never another tenant's rows (§20.1).
- No frontend-only authorization (AGENTS.md hard rule).
- No real student data; synthetic/test data only.
- Base path `/api/v1`; errors JSON `{ code, message, fieldErrors, requestId }`.
- Isolation order: **app-layer primary (C59), RLS second line** (C-1 resolution).
- Pending accounts get a restricted token (MR-3); no data access until approved.
- Super Admin re-verifies (email/OTP) every sign-in + mandatory MFA (BR-027/C-2).
- School-side idle timeout = none (C62/C-3).

## Review Focus
1. **Cross-tenant leak** — a Vendor A token requesting Vendor B's client/role must return empty, not B's rows. Test: `backend/test/tenancy.e2e-spec.ts`.
2. **Client-trusted role escalation** — sending `role: "super_admin"` in a sign-up/login body must be ignored. Test: `auth.e2e-spec.ts`.
3. **Pending-account over-access** — a pending (unapproved) account with a restricted token must not reach any data route. Test: `auth.e2e-spec.ts`.
4. **Hard-coded session value** — changing `SESSION_ACCESS_TTL` env must change token expiry with no code edit. Test: `session-config.spec.ts`.
5. **Refresh reuse** — replaying a rotated (old) refresh token must be rejected. Test: `auth.e2e-spec.ts`.

---

## Task 0: Backend scaffold + health module
**Files:** Create `03_SOURCE_CODE/backend/package.json`, `tsconfig.json`, `nest-cli.json`, `.env.example`, `src/main.ts`, `src/app.module.ts`, `src/config/session.config.ts`, `src/modules/health/health.module.ts`, `src/modules/health/health.controller.ts`, `test/health.e2e-spec.ts`, `test/jest-e2e.json`.

**Interfaces:**
- Produces: NestJS app factory (`createApp()` exportable for e2e), `GET /api/v1/health` → `{ status: "ok" }`, `SessionConfig` service (`get(key): string|number`, reads env).

- [ ] **Step 1:** `cd 03_SOURCE_CODE && pnpm new nest backend` is not available offline — instead create files manually and run `pnpm install` with NestJS core deps (`@nestjs/core @nestjs/common @nestjs/platform-express @nestjs/config @nestjs/jwt reflect-metadata rxjs class-validator class-transformer @nestjs/testing jest ts-jest supertest argon2`).
- [ ] **Step 2:** Write failing e2e test `test/health.e2e-spec.ts` asserting `GET /api/v1/health` returns 200 `{status:"ok"}`.
- [ ] **Step 3:** Run `pnpm test:e2e -- health` — expect FAIL (module not wired).
- [ ] **Step 4:** Implement `HealthController` + wire `HealthModule` into `AppModule`; global prefix `api/v1`.
- [ ] **Step 5:** Run `pnpm test:e2e -- health` — expect PASS.
- [ ] **Step 6:** Commit `feat(m1): nest backend scaffold + health + session config`.

## Task 1 (M1-T01/T02): Vendor + School sign-up with pending state
**Files:** Create `src/modules/auth/*` (controller, service, dto), `src/modules/vendors/*`, `src/modules/clients/*`, migration `04_DATABASE/migrations/0001_identity_tenancy.sql`, e2e `test/auth-signup.e2e-spec.ts`.
**Interfaces:** Produces `POST /api/v1/auth/signup/vendor`, `POST /api/v1/auth/signup/school` (MR-1). Vendor code auto `mID1008+`, unique, never reused (MR-7). School code normalized+unique per campus (MR-7/C22). New accounts `status=pending`, receive restricted token (MR-3).

- [ ] **Step 1:** Failing e2e — sign-up returns 201, `role` from body ignored, status `pending`, restricted token cannot hit a protected data route (403).
- [ ] **Step 2:** Run — expect FAIL. **Step 3:** Implement migration + services. **Step 4:** Run — PASS. **Step 5:** Commit.

## Task 2 (M1-T03): OTP + email verification
**Files:** Modify `src/modules/auth/*`, add `otp_challenges` migration, `test/auth-verify.e2e-spec.ts`.
**Interfaces:** `POST /auth/verify-otp`, `POST /auth/verify-email`. Single-use, expiry, retry/resend limits (BR-030). Both required before activation (BR-021). Outbound email/SMS behind a `Mailer`/`Sms` interface (no real send in tests).

- [ ] Steps: failing test → verify-otp consumes OTP (second use fails) → verify-email → account activates only when both done → PASS → commit.

## Task 3 (M1-T04): Login + tokens + rotating refresh
**Files:** Modify `src/modules/auth/*`, `src/config/session.config.ts`, `sessions` migration, `test/auth-session.e2e-spec.ts`.
**Interfaces:** `POST /auth/login`, `POST /auth/refresh` (rotates, old token rejected), `POST /auth/logout`. Access TTL, refresh TTL, persistent-login window all from `SessionConfig`. Refresh hashed at rest. Role from server.

- [ ] Steps: failing test (role escalation ignored, refresh rotation, replay rejected) → implement → PASS → commit.

## Task 4 (M1-T05/T06): RBAC + server-side tenant scoping
**Files:** Create `src/common/guards/permissions.guard.ts`, `src/common/guards/scope.guard.ts`, `src/modules/roles/*`, RBAC migration enumerating **all §9 actions** (C-4) incl. MR-9/10/11 keys, `test/tenancy.e2e-spec.ts`, `test/rbac.e2e-spec.ts`.
**Interfaces:** `@RequirePermission(key)` + `@RequireScope(...)` decorators; `ScopeGuard` filters by vendor/client from token. Negative: foreign-ID → empty; Sub Vendor never sees parent/sibling (BR-004); BR-012/013 no self-promote.

- [ ] Steps: failing tenancy test → guards + policies → empty-not-leak verified → PASS → commit.

## Task 5 (M1-T07): Audit events
**Files:** Create `src/modules/audit/*`, `audit_events` migration (append-only), `test/audit.e2e-spec.ts`.
**Interfaces:** `AuditService.write({actor, action, target, tenant, meta})`; sensitive actions (approve, suspend, role.grant, password change) auto-audited.

- [ ] Steps: failing test → append-only service (no UPDATE/DELETE) → PASS → commit.

## Task 6 (M1-T08): MFA + session revocation
**Files:** Modify auth module, `mfa_enrollments`/`trusted_devices` migration, `test/auth-mfa.e2e-spec.ts`.
**Interfaces:** `POST /auth/mfa/enroll`, `/auth/mfa/verify`. Mandatory for Super Admin/Main Vendor/Vendor Admin (C60) + BR-027 re-verify each sign-in. Revoke on logout/password change/role change/suspension (C61).

- [ ] Steps: failing test → TOTP enroll/verify + revocation triggers → PASS → commit.

## Task 7 (M1-T09/T10): Negative cross-tenant + acceptance suite
**Files:** Create `test/negative-cross-tenant.e2e-spec.ts`, `test/acceptance.e2e-spec.ts`, CI workflow `.github/workflows/m1-ci.yml`.
**Interfaces:** Full M1-T09 negative suite + M1-T10 acceptance per `08_M1_Task_Breakdown` §3.

- [ ] Steps: all negative cases (foreign-ID empty, sibling isolation, cross-role denied, unassigned→empty) green in CI → commit.

## Task 8: Next.js web console (auth screens)
**Files:** Create `03_SOURCE_CODE/web/package.json`, `next.config.js`, `app/` (sign-up, verify, login, mfa, pending, approval queue), `lib/api.ts`.
**Interfaces:** Calls the NestJS `/api/v1` contract from Tasks 1–6; httpOnly refresh cookie + in-memory access token; never trusts client role.

- [ ] Steps: scaffold → sign-up/login/verify/pending screens wired to API → manual contract check against running backend → commit.

## Deferred (blocked by local env, tracked separately)
- **Flutter Android app** (`03_SOURCE_CODE/mobile`) — Flutter/Dart SDK not installed on this machine. Scaffold once SDK available; consumes same `/api/v1` auth contract.
- **Live Postgres RLS + e2e** — no local Postgres/Docker. Unit tests run without DB; RLS policies land as migrations and are validated once a Postgres instance is provisioned (DevOps/C58 track).
