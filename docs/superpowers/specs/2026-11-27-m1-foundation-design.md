# EDUMID — M1 FOUNDATION DESIGN (Build Specification)

> Approved for build · 27 Nov 2026 · Owner authorized Phase 1 (this session).
> Builds on `07_AI_AGENTS/Reports/Phase1/M1/01…08` + folds Pre-M1 review findings MR-1…12, C-1…4.
> AGENTS.md applies in full: server-side authz, no invented business rules, tests + docs per task.

## 1. Intent & why

Build the **M1 Identity & Tenancy foundation** (PRS §7.2 Step 1) as the first runnable slice of
EdumID: sign-up → verification → approval → login → scoped access → audit, across a **NestJS
backend**, a **Next.js web console**, and a **Flutter Android shell**. Everything later (students,
photos, orders, attendance, finance) sits on this base, so it must be correct, secure, and
tenant-isolated before any M2 module is added.

Out of scope for M1 (per `08_M1_Task_Breakdown` §1): student data, photos, proofs, orders,
production, finance, attendance, bus tracking. Those are M2+.

## 2. Decisions locked (this session)

| Decision | Choice | Source |
| --- | --- | --- |
| Database | PostgreSQL | ADR-001 (approved 21 Nov) |
| Mobile | Flutter (Android first; iOS later) | ADR-002 (approved 21 Nov) |
| Backend | NestJS (Node/TypeScript) | ADR-001 ecosystem rationale |
| **Web console** | **Next.js (React/TypeScript)** | **NEW — ADR-006 (this doc), owner-approved** |
| Session policy | Configurable, provisional defaults, **no hard-coded lifetimes** | ADR-003/D-014 (under review) |
| Tenant isolation | App-layer (NestJS) primary + Postgres RLS second line | C-1 resolution + owner choice |

ADR-006 (Web = Next.js) is recorded because ADR-002 approved Flutter **for mobile only**; the web
framework was never locked. Flutter web is **not** used.

## 3. Folding the Pre-M1 findings (MR-1…12, C-1…4) into M1

These are no longer "open findings" — they are build requirements in M1:

- **MR-1** `POST /auth/signup/school` endpoint — added to auth module.
- **MR-2** `POST /auth/reset-password` (separate from forgot-password) — added.
- **MR-3** Pending accounts receive a **restricted token** (no data access, only
  verify/resubmit/approval-status) — token claims carry `account_status=pending`.
- **MR-4** Verify & Lock guard: `student.lock` + protected Admission Number (M2 data, but the
  `student.lock` permission key + audit hook stubbed now).
- **MR-5** **Separate state machines** per entity — no shared status field. M1 defines the pattern;
  each M2 entity gets its own status enum + transition table.
- **MR-6** Issued-invoice **immutability** (C8) — the append-only/immutable-record pattern is
  established in M1 via `audit_events`; applied to invoices in M2 finance.
- **MR-7** Vendor code (`mID…`, unique, never reused) + school-code normalization/uniqueness (C22,
  each campus independent) — enforced in `vendors`/`clients` schema now.
- **MR-8** C62 inactivity rule — inactivity **never** auto-logs-out school-side roles; enforced in
  the session config (no idle timeout for Principal/Teacher/Staff).
- **MR-9** C66 suspension scoping — Principal suspends only Teachers/Staff in own school; encoded in
  the RBAC matrix + scope guard.
- **MR-10** C62–C65 lifecycle permissions (deactivate=Super Admin, suspend school=C65, perm-delete
  school=C64) — enumerated in the RBAC matrix.
- **MR-11** `prod.assign_pm` (C47), `finance.set_reprint_rate` (C57), `vendor.view_billing` (C27/C83)
  permission keys — added to the §9 matrix.
- **MR-12** Monthly restore test (C58) — referenced in the backup/deploy doc; belongs to DevOps
  track, tracked as a non-M1 follow-up.
- **C-1** Isolation re-ordered: **app-layer primary (C59), RLS additive** (matches owner choice).
- **C-2** BR-027: Super Admin re-verifies (email/OTP) on every sign-in + mandatory MFA — enforced.
- **C-3** School-side idle timeout = **none (C62)**; the 14-day idle proposal is dropped.
- **C-4** RBAC matrix enumerates **all §9 actions** with explicit "not granted" cells.

## 4. Architecture

### 4.1 Backend — `03_SOURCE_CODE/backend` (NestJS)

- NestJS 10, TypeScript, `@nestjs/config` for all session/tenant values.
- Modules: `auth`, `vendors` (tenancy), `clients`, `roles` (RBAC), `users`, `audit`, `health`.
- Auth: `@nestjs/jwt` access+refresh; refresh **rotating + hashed at rest**; argon2 password hash.
- Guard chain (every protected route): `AuthGuard` → `PermissionsGuard` (permission key) →
  `ScopeGuard` (vendor/client/project/assignment from verified token, never headers/client body).
- Pending accounts: restricted token role, only verification/approval-status routes allowed.
- Session lifetimes, MFA policy, persistent-login flags → **all read from `SessionConfig`**; no
  literals in code (D-014/R-3).
- Errors: JSON `{ code, message, fieldErrors, requestId }`; no DB internals leaked.
- Idempotency-Key support scaffolded; pagination `page`/`page_size` (default 50, max 200).
- Audit: `audit_events` **append-only**; sensitive actions write actor/action/target/tenant.

### 4.2 Database — `04_DATABASE` (PostgreSQL 16)

M1 tables only (rest are M2+): `vendors`, `vendor_applications`, `clients`, `users`, `roles`,
`permissions`, `role_permissions`, `user_roles`, `otp_challenges`, `sessions`,
`mfa_enrollments`, `trusted_devices`, `audit_events`, `school_codes`.

- UUID PKs, `timestamptz` timestamps, `created_by`, soft-delete (`deleted_at`) where required.
- Tenant columns: `owner_vendor_id` (vendor-owned), `client_id` (school-owned).
- **RLS policies enabled as a second line**; app-layer scope filter is primary (C-1).
- Vendor code unique + never-reused; school code normalized + unique per campus (MR-7).
- Migrations via a versioned SQL tool (node-pg-migrate) in `04_DATABASE/migrations`.

### 4.3 Web console — `03_SOURCE_CODE/web` (Next.js)

- Next.js 14 (App Router), TypeScript, Tailwind. Role-aware console shell.
- Pages for M1 only: vendor sign-up, school sign-up, OTP/email verify, login (+MFA challenge),
  pending/approval-status, vendor approval queue, role & permission viewer, session/audit viewer.
- Auth via httpOnly refresh cookie + in-memory access token; **no role trusted from client** —
  every screen calls the API which re-checks permission + scope server-side.
- No frontend-only authorization; hidden controls are convenience only.

### 4.4 Android — `03_SOURCE_CODE/mobile` (Flutter)

- Flutter shell only for M1: login, OTP/email verify, MFA prompt, pending/locked states, a
  "you are scoped to X" home placeholder.
- No student/photo/order features (M2+). Token storage via `flutter_secure_storage`.
- Note: ADR-002 reuse is conditional on the existing Flutter-repo audit (R-6/§23 gap 24) — that
  audit is a **pre-M2** task; M1 builds a clean shell, not a reuse claim.

## 5. Goals / non-goals / anti-goals

- **Goals:** working auth + tenancy; server-side scope enforced; negative cross-tenant tests green
  in CI; audit trail; Next.js + Flutter clients can authenticate against the same API.
- **Non-goals:** no real student data, no M2 modules, no production hosting/deployment hardening.
- **Anti-goals (failure):** any tenant seeing another tenant's rows; client-trusted roles; a
  hard-coded session lifetime that breaks when D-014 finalizes; an endpoint released without its
  security test (F6/F7 gate).

## 6. Test & acceptance

- Per-task security tests (F1–F7). **No foundational endpoint merges without its test.**
- M1-T09 negative suite: foreign tenant IDs → empty (never another tenant's rows); Sub Vendor never
  sees parent/sibling; cross-role access denied; unassigned Teacher roster empty.
- M1-T10 acceptance suite in CI: sign-up, session, MFA, tenancy.
- Acceptance per PRS §8.1/§8.2 + `08_M1_Task_Breakdown` §3.

## 7. What's left to the builder / open

- D-014 final session values (config placeholders now; swap on owner approval — no code change).
- C58 backup feasibility (DevOps, non-blocking for M1 code).
- C21 perf benchmark (separate from M1).
- Flutter-repo audit before any reuse claim (pre-M2).

## 8. Build order

M1-T01 Vendor sign-up+approval → T02 School sign-up → T03 OTP/email → T04 login+tokens →
T05 role builder/RBAC → T06 tenant scoping (RLS+app) → T07 audit → T08 MFA+revocation →
T09 negative tests → T10 acceptance suite. Backend first (T01–T08), web + Flutter clients track
the same auth contract in parallel once T04 is stable.
