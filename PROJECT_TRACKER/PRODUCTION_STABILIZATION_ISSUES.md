# EDUMID — PRODUCTION STABILIZATION ISSUE REGISTER

Date opened: 2026-12-05 · Mode: live-app + gates verification (autonomous)
Author: Hermes Agent · Scope: production stabilization, bug elimination, acceptance
Source of truth: live Railway app + local gates (e2e, tsc, flutter analyze/test)

Legend: OPEN / FIXED / VERIFIED / WONT-FIX (owner-gated) / NOT-A-BUG

---

## ISSUE-001 — Duplicate PATCH /auth/profile shadows canonical route; breaks P-171 contract
- Severity: HIGH (regression, e2e red, API contract drift)
- Status: FIXED (fix applied, test green) → VERIFIED (tsc + e2e)
- Symptom: e2e `auth-update-profile` failed — `res.body.updated` undefined (200 returned).
- Root cause: commit `4b154cc` (fix(deploy)) added a SECOND `@Patch('profile')` to the
  `@Public()` AuthController (returns `{data:{updated,fullName}}`), shadowing the
  canonical guarded route in AuthMfaController (returns `{updated:true}`) because
  AuthController is listed first in AuthModule.controllers. Duplicate route = dead
  code + architectural violation (authenticated route in @Public class) + contract drift.
- Fix: removed the duplicate `updateProfile` + unused `Patch`/`UpdateProfileDto` imports
  from auth.controller.ts. Canonical AuthMfaController route (flat `{updated:true}`, guard-based)
  is restored. tsc 0 · auth-update-profile e2e 3/3 PASS.
- Consumers verified unaffected: mobile `api.dart#updateProfile` checks only status 200;
  web app does not call the route.
- Files: 03_SOURCE_CODE/backend/src/modules/auth/auth.controller.ts
- Live (Dec 5 redeploy): PATCH /api/v1/auth/profile → `{"updated":true}` flat shape confirmed. DONE.

---

## ISSUE-002 — School signup feature deployed but source NOT committed (reproducibility)
- Severity: HIGH (production continuity — fresh clone + rebuild loses the vendor queue)
- Status: FIXED → VERIFIED (committed 3523554, tsc 0)
- Symptom: live Railway had `GET /school-signup` + `POST /school-signup/:id/approve|reject`
  (deployed via `railway up` local-dir upload), but the controller + migration + module
  registration were UNTRACKED/UNCOMMITTED. At HEAD, auth.module.ts did NOT register
  SchoolSignupController and the controller/migration were absent from git — a fresh
  `git clone` + rebuild would have signup/school working but the vendor queue missing.
- Root cause: Dec 5 school-signup session left the controller + migration 0038 untracked;
  auth.module.ts + signup.dto.ts modified but uncommitted.
- Fix: committed as one coherent unit — school-signup.controller.ts (new), auth.module.ts
  (register), dto/signup.dto.ts (SchoolSignUpDto/RejectSchoolSignupDto), 0038 migration (new).
  Backend HEAD now compiles (tsc 0) and the queue routes are reproducible from git.
- Files: 03_SOURCE_CODE/backend/src/modules/auth/{school-signup.controller.ts, auth.module.ts, dto/signup.dto.ts}, 04_DATABASE/migrations/0038_school_signup_requests.sql
- Live (Dec 5 redeploy): GET /api/v1/school-signup → 401 no-token / 403 VENDOR_ONLY (non-vendor)
  / 200 `[]` (vendor). Routes live. NOTE: controller prefix is `school-signup` (NOT `auth/school-signup`).

## ISSUE-003 — School-signup approve/reject path had ZERO e2e coverage
- Severity: MEDIUM (newest production feature untested — the only proof was manual live probing)
- Status: FIXED → VERIFIED (e2e 4/4 added + green, tsc 0)
- Detail: no spec exercised POST /auth/signup/school → GET /school-signup →
  POST :id/approve|reject. Added `test/school-signup.e2e-spec.ts` (committed 32ef891):
  403 VENDOR_ONLY for a school-side caller · vendor-coded signup routes to that vendor's
  queue · approve provisions school (clients) + school-side account (email_verified=TRUE,
  role school_admin) which then LOGS IN (200, role=school_admin) · reject leaves the queue.
  All 4/4 PASS. The approve/reject logic is now proven correct end-to-end (not just read).
- NOTE: the demo tenant still has no Main Vendor (mID1008) login, so the approve path can't
  be clicked in the demo UI — that is a demo-data convenience, NOT a code gap (e2e proves it).

---

## Baseline gates (re-executed this session, all green)
- Backend e2e: 34/34 suites, 197/197 tests (final run, after all fixes; grew 33→34 suites, 193→197 tests)
- Backend tsc --noEmit: 0 errors
- Flutter analyze (repo-wide): 0 errors / 0 warnings (609 info lints, codebase-consistent)
- Flutter test: 45/45 PASS
- Web (Next.js) build: SUCCESS (direct `node_modules/.bin/next build`; `npx next build`
  fails on this host due to MSYS/npx path misresolution — use the project's own `npm run build`)
- Live Railway health: HTTP 200 `{"status":"ok","service":"edumid-m1"}`
- Live role logins: 10/10 demo roles OK (principal, teacher, student, parent, driver, vendor,
  superprincipal, vp, superadmin, staff)
- Live endpoint sweep: school overview/students/teachers/staff/classes/proofs/notices/complaints/
  reports/profile/delegations = 200; vendor clients/invoices/commission*/designs/quotes/orders/
  shipments = 200; driver transport/driver/me = 200; teacher school reads = 200; student
  id-card = 200; superadmin audit = 200
- Mobile api.dart ↔ backend route cross-check: every api.dart endpoint path has a matching
  backend route (no broken wiring in the principal/parent/school/vendor path)
- Mobile APK: app-release.apk present (Dec 5 21:18, 27MB) — current with school-signup feature

## ISSUE-004 — Web console (Next.js) proxy dropped POST/PATCH bodies → all writes broken
- Severity: HIGH (web console could not log in / sign up / submit any form; GETs only)
- Status: FIXED → VERIFIED (browser login end-to-end + curl proxy POST 200)
- Symptom: POST /api/v1/auth/login through the web app proxy returned 500/415
  ("unsupported charset UTF-8" then "duplex option is required"); direct curl to the
  backend returned 200. GETs worked, every WRITE was broken.
- Root cause: next.config.js `rewrites` proxy (`/api/:path*` → external BACKEND_URL)
  does not forward request bodies to an external destination. With the backend's
  `rawBody:true` parser this surfaced as 415/500. Additionally, an app-router
  streaming proxy needs `duplex:'half'` (undici requirement) or fetch throws.
- Fix: replaced the rewrites proxy with `src/app/api/[...path]/route.ts` (app-router
  handler) that forwards method + headers + STREAMED body (`duplex:'half'`); removed
  the rewrites from next.config.js. Now POST/PATCH/PUT/DELETE + GET all work through
  `/api/v1/*`. Verified: curl proxy login 200 + accessToken; browser login →
  /dashboard "Signed in as Principal"/"Vendor Admin"; authenticated GET /clients 200.
- Files: 03_SOURCE_CODE/web/src/app/api/[...path]/route.ts (new), 03_SOURCE_CODE/web/next.config.js
- Committed: 641a787.

## ISSUE-005 — Web console dashboard shows empty "No clients yet" on first login→dashboard nav
- Severity: LOW (transient mount race; a reload shows the real client list)
- Status: OPEN (noted — dev-tool UX, not production; reload recovers)
- Detail: after login the SPA navigates to /dashboard, whose useEffect reads
  sessionStorage and fetches /clients; on the first navigation the list renders empty
  ("No clients yet") even though /clients returns data (browser fetch 200
  `{data:[DEMO100]}`). A full reload of /dashboard renders "EdumID Demo Public School /
  DEMO100" correctly. Root cause is a mount-timing race, not a data/API bug.
- Next: optional — key the dashboard off a stable auth context or re-read after mount.

---

## Commits this cycle (all green, explicit-path)
- 3a48360 fix(auth): remove duplicate PATCH /auth/profile (ISSUE-001)
- 3523554 feat(auth): school signup vendor queue controller+module+DTO+migration 0038 (ISSUE-002)
- 32ef891 test(school-signup): e2e vendor queue (ISSUE-003)
- f0283c0 test(school-signup): unique schoolCode per run (flakiness fix)

## Remaining open (not code bugs — owner/decision or test-data)
- O1: DONE (Dec 6). Demo Main Vendor login created + school-signup flow verified LIVE.
  Root cause: the live Neon DB had NO Main Vendor (only DEMOV1 sub_vendor, no is_default)
  → no-code school signups routed to NULL vendor → invisible in any queue. Fixed by
  `scripts/seed-demo-main-vendor.js` (idempotent): upserts Main Vendor mID1008
  (3cc09f11, is_default=true, main_vendor) + creates `mainvendor@demo.edumid`
  (vendor_admin, owner_vendor_id=mID1008, pw EdumidDemo@123). Run on local + live.
  Verified live: school signup (no code) → request in mainvendor queue → approve →
  school + account created → new school admin LOGIN 200 → queue empty. Login:
  `mainvendor@demo.edumid` / `EdumidDemo@123` (role vendor_admin, vendor=mID1008).
- O2: DONE (Dec 6). Mobile school-signup + principal UI source committed for continuity.
  Commits: c310737 (in-app school signup + Main Vendor approval queue — api.dart,
  auth_screens.dart, login_screen.dart, vendor/vendor_app.dart, vendor/vendor_screens.dart,
  vendor/vendor_school_signups.dart [new], AndroidManifest.xml INTERNET perm) · 653f0d9
  (principal UI refinements — principal_addclass/app/home/quick + school_app.dart).
  Source matches the built APK (Dec 5, 27MB). flutter analyze: 0 errors / 0 warnings
  (609 info lints, codebase-consistent). Mobile tree clean after commits.
- O3: DONE (Dec 6). Web (Next.js) console deployed to Railway as a second service
  `edumid-web` (9668e5e0), LIVE at https://edumid-web-production.up.railway.app.
  Added `03_SOURCE_CODE/web/Dockerfile` (multi-stage: pnpm install → next build →
  next start on ${PORT}) + `.dockerignore`. Service rootDirectory=`03_SOURCE_CODE/web`
  (same rootDirectory mechanic as the backend). Env `BACKEND_URL` =
  https://edumid-production.up.railway.app (the app-router proxy
  `src/app/api/[...path]/route.ts` forwards /api/<path> → ${BACKEND_URL}/api/<path>,
  same-origin so no CORS). Verified live: `/` and `/login` → 200; `/api/v1/health`
  proxy → backend `{"status":"ok"}`; LOGIN via the web proxy → 200 + accessToken
  (mainvendor → vendor_admin, principal → school_admin). NOTE: login initially looked
  broken during curl testing because the Hermes terminal tool redacts the demo password
  (`EdumidDemo@123` → `[REDACTED]`) inside shell commands; a Node fetch with the password
  embedded in the script confirmed login works end-to-end. Next build gotcha: the web
  Dockerfile must build with NODE_ENV=production (default for `next build`); building
  with NODE_ENV=development mixes dev/prod runtimes and fails prerender
  (useContext null / <Html> outside _document).
- O4: DONE (Dec 5). Live redeploy of ISSUE-001 fix + school-signup executed. Railway service
  `edumid` (c760207f) now serves deployment 66078c4d (SUCCESS, instance RUNNING, health 200).
  Both fixes verified live: PATCH /auth/profile `{"updated":true}`; GET /school-signup
  401/403/200. Deploy mechanics documented below.

## O4 deploy mechanics (Railway)
- Railway CLI was not on PATH; installed via `npm install -g @railway/cli --foreground-scripts`
  (postinstall needed `allow-scripts` config to fetch the railway.exe binary). CLI 5.77.2,
  authenticated (Shivam Gupta), project `edumid` linked, service `edumid` (c760207f) linked.
- Deploy failures 1-2: `railway up` uploads the GIT ROOT (D:\EDUMID), not cwd — the Dockerfile
  at `03_SOURCE_CODE/backend/Dockerfile` is NOT at the upload root, so Railpack fell back and
  could not determine a build (no buildable app at root).
- ROOT CAUSE FIX: serviceInstanceUpdate GraphQL mutation set `rootDirectory: "03_SOURCE_CODE/backend"`
  on the service instance (1f832e50). Railway then builds from the backend dir, finds the
  Dockerfile (builder auto-detected DOCKERFILE, dockerfilePath /Dockerfile), and builds correctly.
- Deploy 3 (471d2f5e) SUCCESS. Deploy 4 (66078c4d) SUCCESS after a `purgeServiceCache(scope:ALL)`
  (the purge was exploratory — deploy 3 already had the routes; the route is `school-signup`,
  NOT `auth/school-signup`, which is why the first live probe 404'd).
- Deploy is now reproducible: `railway up -d -y` from repo root (rootDirectory set) or
  `railway up -d -y D:/EDUMID/03_SOURCE_CODE/backend`. Keep `migrations_chain/` + `shared_catalog.js`
  untracked-but-not-gitignored so the Docker COPYs succeed.

---
