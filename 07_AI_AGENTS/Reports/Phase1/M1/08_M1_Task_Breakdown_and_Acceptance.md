# EDUMID — M1 TASK BREAKDOWN & ACCEPTANCE CRITERIA

> M1 implementation specification · 21 Nov 2026 · **Planning only — no execution.**
> Source: PRS §7.2 (build order step 1 = identity & tenancy), §8.1/§8.2 (acceptance), backlog T-004…T-009, F1–F7.

## 1. Scope of M1
M1 = **Identity & tenancy foundation** (PRS §7.2 Step 1): sign-up, approval, OTP/email verification,
login, 15-min tokens, rotating refresh, 365-day school-side login, MFA, role builder, server-side
scoping, audit events, session revocation, negative cross-tenant tests, automated acceptance tests.

**Explicitly NOT in M1:** student data, photos, proofs, orders, production, finance, mobile app.
Those are M2+.

## 2. Task breakdown (maps to backlog T-004…T-009 + T-064/065; F1–F7 increments)

| Task | Title | Increment | PRS ref | Acceptance criteria |
| --- | --- | --- | --- | --- |
| M1-T01 | Vendor sign-up + approval flow | F1 | §13.1–13.2, C2/C41 | Two-stage; pending has no access |
| M1-T02 | School Admin sign-up | F1 | §13.2 | Pending under Default Vendor |
| M1-T03 | OTP + email verification | F1 | §13.2, BR-021/030 | Both required; expiry + limits |
| M1-T04 | Login + 15-min access token + rotating refresh | F1 | §13.5, C61 | Role from server; refresh rotates |
| M1-T05 | Role builder + permission matrix | F2 | §14.13, C73, BR-012/013 | Admin can't exceed own; no self-promotion |
| M1-T06 | Server-side tenant scoping (RLS + app layer) | F3 | §2.3, §5.6, C59, BR-014 | Every endpoint scoped |
| M1-T07 | Audit events (append-only) | F4 | §17, §5.6 | Sensitive actions audited |
| M1-T08 | MFA + session revocation | F5 | §13.5, C60/C61 | Mandatory roles; revoke on change |
| M1-T09 | Negative cross-tenant test suite | F6 | §8.2 Tenancy | All foreign-ID tests pass in CI |
| M1-T10 | Automated acceptance tests | F7 | §8.2 | Tenancy/sign-up/session/MFA suite in CI |

## 3. M1 acceptance criteria (from PRS §8.1/§8.2)
- **Tenancy**: foreign tenant IDs return no data; Sub Vendors never see parent/sibling data.
- **Sessions/MFA**: 15-min tokens; 365-day school-side; revoke on change/suspension; mandatory MFA roles; **inactivity alone never logs out Principal/Teacher/Staff (C62)**.
- **Pending accounts**: restricted token only — no access until approval + role assignment (MR-3).
- **Sign-up**: no access until approval + role assignment; invalid/suspended codes rejected, no fallback.
- **No foundational endpoint released without its security tests** (F6/F7 gate).
- Code review passed; documented; no console errors; no SQLi/XSS (security audit).
- Client sign-off on the functional requirements in scope.

## 4. Exit criteria for M1
- All 10 M1 tasks complete with tests green in CI.
- M1 acceptance criteria verified.
- Owner/QA sign-off on the M1 increment.

## 5. Dependencies/gates for M1
- **Database (ADR-001) approved** — yes (PostgreSQL). Schema design in doc 01.
- **Session policy (ADR-003/D-014)** — **UNDER REVIEW**: M1-T04/T08 must read session values from
  configuration and remain unchanged when the owner finalizes the policy. No hard-coded lifetimes.
- **Mobile (ADR-002) approved** but does **not** gate M1 (backend foundation is DB-gated only).

## 6. Non-finality
M1 task breakdown and acceptance proposal. **M1 execution is NOT authorized** — Phase 1 requires a
separate explicit owner instruction. This document only prepares the spec.
