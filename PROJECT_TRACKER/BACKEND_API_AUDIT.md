# EDUMID — Backend/API/Database Integration Audit (D-02)

Date: 2026-12-07 · Method: live-backend audit against the RUNNING local backend (`node dist/src/main.js`, :3000, prefix `api/v1`) + read-only psql against :5433. Read-only; no files edited.

## 1. API health & base URL
| Env | Base URL | Health | Evidence |
|---|---|---|---|
| Local | `http://localhost:3000/api/v1` | ✅ `{"status":"ok","service":"edumid-m1"}` | curl |
| Production | `https://edumid-production.up.railway.app/api/v1` | ✅ `{"status":"ok","service":"edumid-m1"}` | curl |
| Web→backend | `process.env.BACKEND_URL \|\| 'http://localhost:3000'` via Next route-handler pass-through (`web/src/app/api/[...path]/route.ts`) | ✅ real backend reached; backend re-checks auth+scope | source read |

## 2. Login & tokens (live)
- `POST /auth/login` principal@demo.edumid → **200**, `role=school_admin`, accessToken issued.
- `POST /auth/login` mainvendor@demo.edumid → **200**, `role=vendor_admin`, accessToken issued.
- Role is server-resolved (not client-supplied) — matches `edumid-m1-backend` invariant.
- `/auth/contexts` (principal) → **200** real memberships `[school_admin:db3e60e5-…]` (route exists in `auth-mfa.controller.ts:85`; the web comment claiming "no route yet" is STALE — web wiring gap, not backend).
- `POST /auth/refresh`, `/auth/logout`, MFA, password, OTP routes all present in `auth` controller (enumerated).

## 3. Role & tenant checks (live)
- Vendor token → `GET /school/overview` (client-scoped) → **403 `{"code":"SCOPE","message":"No tenant scope"}`** — cross-scope isolation WORKS.
- No token → `GET /school/overview` → **401** — AuthGuard works.
- Vendor token → `GET /clients` → **200** `data[1]` (vendor sees its own clients).
- `{data:[]}` empty-not-leak pattern present across imports/students/finance/photos/templates services (no cross-tenant rows leaked).

## 4. Database saves / persistence (live, ground-truth comparison)
`GET /school/overview` (principal) → `counts:{students:16, staff:3, classes:7}`. Direct read-only psql for the principal's `client_id=db3e60e5-…`: **students=16** (exact match), complaints=1, notices=1. → **real persisted data, not hardcoded** (no `data:[]` or literal counts in the service's happy path).

## 5. Mock / hardcoded responses scan
- No fabricated/hardcoded happy-path data found. The `{data:[]}` returns are the empty-not-leak pattern (correct).
- **Stubs (honestly labeled, NOT fakes):**
  1. `staff.service.ts:100` — gate-scan `persisted:'audit_only'`: validates + audits the scan (C16 security event inserted into `audit_events`) but does NOT persist to a `gate_scans`/`attendance` table (none exists). Business event recorded in audit only. **Owner-gated schema** (PRS gate-scan migration not yet authored).
  2. `staff.service.ts:111` — bus-manifest `Boarding status is a stub`.
- `public.service.ts:160` — placeholder gateway comment (no external call; nothing breaks).
- `school-data.service.ts:85` — former hardcoded `0` now reads the seeded table (fixed).

## 6. Open gaps recorded (owner-gated, honest)
- **Gate-scan/attendance persistence** — needs a PRS gate-scan migration + table (C16). Currently audit-only. → queue as OWNER_GATED.
- **`/internal-admin` aggregates** — web shows honest "no backing admin-scope endpoint" message (no fake data). Backend admin-scope aggregate endpoint not exposed. → queue as OWNER_GATED (is an admin aggregate endpoint in scope?).
- **MFA** — backend has endpoints; web MFA page comments say backend endpoints "require an authenticated token" — partial web wiring. → web item, not backend.

## Verdict
Backend core (health, base URL, login/token, role+tenant isolation, persistence) is **VERIFIED working** against the running build. No P0/P1 backend defect found in the audited surface. Two honest stubs and one owner-gated admin-aggregate gap recorded — none is a fake; each is labeled and scoped. NO security isolation failure observed (cross-scope 403, anon 401, empty-not-leak).