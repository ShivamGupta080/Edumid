# DEPLOY BLOCKERS — recorded 2026-12-14

> Record only. NOT fixed yet. These block a safe production deploy of the
> merged `main` (22c4b9a) until each is resolved or explicitly accepted.

## B1. Photo upload permission missing on a fresh database
- **Where**: `test/school-p1-3.e2e-spec.ts` — P1-3 journey (settings gate + send-print + vendor card build).
- **Fresh DB symptom**: `403 {"code":"FORBIDDEN","message":"Missing permission: student.photo.upload"}` — the test expects `PHOTO_UPLOAD_DISABLED`.
- **Shared/dev DB**: same suite passes (P1-3 green on :5433).
- **Root cause**: bare fresh DB (migrations 0001–0059 only) does not seed the `student.photo.upload` grant the dev DB has. Fresh-DB seed/config data is missing, not a code regression.
- **Resolution needed**: seed/grant `student.photo.upload` for the P1-3 test role in fresh-DB setup (or make the test set it up), so fresh-DB e2e is equivalent to dev.

## B2. 0058 missing from the tracked migration chain
- **Where**: `04_DATABASE/migrations/` (tracked chain) vs `03_SOURCE_CODE/backend/migrations_chain/` (PROD chain, gitignored).
- **Facts**: `0058_notices_targeting` exists ONLY in `migrations_chain/` (gitignored, PROD deploy chain). It is NOT tracked in `04_DATABASE/migrations/`. `git ls-files` for a 0058 file returns nothing.
- **Impact**: a clean clone's tracked chain (`04_DATABASE`) is missing 0058 → the tracked chain and the PROD chain have drifted. A clean-clone deploy would miss 0058.
- **Resolution needed**: owner decision — mirror 0058 into `04_DATABASE/migrations/`, OR un-ignore `migrations_chain/` so the whole chain is tracked (overrides `.gitignore:76-78` owner rule), OR accept chain-only and document.

## B3. Differences between the old (dev/shared) and fresh database
- **Where**: fresh DB `edumid_fresh_1797243515` (migrations 0001–0059, no seed data) vs shared `:5433 edumid` (seeded dev DB).
- **Symptoms on fresh DB only**:
  - `auth-session` (7 tests): `null value in column "owner_vendor_id" of relation "clients" violates not-null constraint` — test seed inserts a client without `owner_vendor_id`.
  - `m8-bench` (2 tests): `503 RETAIL_SUBSIDIARY_NOT_CONFIGURED` — Default Main Vendor (retail subsidiary, C67/C79) not configured.
  - `school-p1-3` (1 test): `Missing permission: student.photo.upload` (see B1).
- **Proof not a regression**: same code (`d08a44a`) on shared :5433 → these 3 suites pass 21/21.
- **Root cause**: fresh DB is bare (migrations only). Dev DB carries seed/config data (Main Vendor, owner_vendor_id, role grants) that the fresh DB lacks. The two are NOT equivalent.
- **Resolution needed**: either seed the fresh DB with the same baseline data as dev (a seed fixture), or make the failing tests self-seed their prerequisites. Fresh-DB e2e is only meaningful once the DBs are equivalent.

## B4. 0059 must reach production together with the code
- **Where**: `04_DATABASE/migrations/0059_vp_proof_approve_regrant.sql` (tracked, commit 39c6455) + `03_SOURCE_CODE/backend/migrations_chain/0059_vp_proof_approve_regrant.sql` (PROD chain, on disk, gitignored).
- **Why**: the VP proof sign-off fix (D-46) restores `proof.approve` on `vice_principal` via migration 0059. The code (`school-proof.controller.ts` sign-off + bulk-sign-off) requires VP to hold `proof.approve` so PermissionsGuard passes and AbacGuard can enforce active-delegation (`NOT_DELEGATED`). Deploying code WITHOUT 0059 → VP gets hard `403 FORBIDDEN` (0057 revoke still in effect); deploying 0059 WITHOUT the code is harmless but incomplete.
- **Resolution needed**: deploy 0059 with the code in the SAME release — `railway up --service c760207f… --no-gitignore -d -y` (migrations_chain is gitignored, so `--no-gitignore` is REQUIRED to carry 0059).

## B5. Owner logs in as school_admin but needs all campuses
- **Where**: Owner app (`owner_app_prototype.html` uses `role: 'school_admin'`); backend has NO `owner` role.
- **Facts**: the school Owner app user authenticates as `school_admin` (role resolved server-side from `user_roles`). `super_admin` (865 assignments) is the platform owner authority, NOT the school-owner app. `school_admin` is campus-scoped.
- **Requirement (owner)**: a school Owner must never be `super_admin`, and needs ALL campuses (multi-campus access).
- **Gap**: `school_admin` is campus-scoped (PRS C22: each campus independent, no cross-campus access). The Owner needs a school-wide (all campuses) scope that `school_admin` does not provide, and there is no `owner` role to carry it.
- **Resolution needed**: owner decision — introduce an `owner` role (school-wide scope, multi-campus) OR a school-wide scope on `school_admin` for owner-app users. Do NOT grant `super_admin` to school owners. Not fixed yet.
