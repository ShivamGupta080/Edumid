# EDUMID — Security & Tenant Isolation Audit (E-01)

Date: 2026-12-07 · Method: live-backend probes against the RUNNING backend (:3000) — role escalation, cross-tenant IDOR, PII projection, scope isolation, auth. Read-only; no code changed.

## Tested (live, allowed AND forbidden)
| Check | Input | Result | Verdict |
|---|---|---|---|
| Role escalation | `POST /auth/login` body `role:'super_admin'` (principal creds) | **400** — body role rejected (server resolves role) | ✅ PASS (invariant: never client-supplied role) |
| Auth guard | `GET /school/overview` no token | **401** | ✅ PASS |
| Cross-scope | vendor token → client-scoped `/school/overview` | **403 `{"code":"SCOPE","message":"No tenant scope"}`** | ✅ PASS |
| Cross-tenant IDOR | principal token → `GET /students/<foreign-tenant-id>` | **404** (empty-not-leak) | ✅ PASS |
| Tenant scoped list | principal token → `/school/students` | 200, only own 16 rows | ✅ PASS |
| PII projection (C28) | `/school/students` row shape | `id,admissionNo,fullName,rollNo,gender,guardian,bloodGroup,status,classId,className` — NO parent_phone/address/aadhaar | ✅ PASS |
| Empty-not-leak | imports/students/finance/photos/templates services | `{data:[]}` on no-scope (never another tenant's rows) | ✅ PASS (source) |

## Not tested (recorded honestly)
- Full permission-key matrix (all 35 §9 keys × roles) — needs a seeded permission-grant audit; deferred to a follow-up (not a failure, just not exercised this pass).
- Audit-trail completeness on every sensitive write — spot-checked `audit_events` insert in staff gate-scan; full walk deferred.
- Refresh-token replay / MFA brute-force — endpoints present; not exercised.

## Verdict
Core tenant isolation + auth + PII protection are **VERIFIED working** against the running build. No IDOR/BOLA, privilege-escalation, or PII leak found in the audited surface. Remaining security surface (full permission matrix, audit completeness, refresh/MFA) is a follow-up sweep, not an observed failure.