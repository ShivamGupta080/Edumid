# DEPLOY + ROLLBACK PLAN (0064 / 0066 reconcile) — PLAN ONLY, nothing run

2026-12-17. Evidence-based; every claim below was measured this session.

## 0. What is now proven

- Prod DB: **Neon**, `neondb`, PostgreSQL **18.7**. `pgmigrations` = 68 rows, ends `0065_bulk_import`.
- Backups, outside git, restore-verified:
  - `D:/EDUMID_BACKUPS/prod_neon_20261217.dump` (522,783 B → 121 tables, 68 pgmigrations, 408 students)
  - `D:/EDUMID_BACKUPS/migrations_chain_copy_20261217` (67 files)
- Tracked folder `04_DATABASE/migrations/` reproduces prod **1:1 in schema** — normalized catalog
  diff (tables, columns, constraints, triggers, indexes, functions, sequences, types) = **ZERO**.
- Data diff vs prod, after the 0064 reconstruction (commit `3bdf733`):
  - `0066_vendor_admin_console_reads` grants (3 read keys for vendor_admin) — new, not on prod. Expected.
  - `auditor_ok`, `auditor_no`, `auditor_list` — 3 manual role rows in prod (is_system=false,
    created 2026-11-27 03:53, no grants, predate 0064 by 18 days). Deliberately NOT recreated.
  - Nothing else. `access.manage` and its 3 grants now match on both sides.
- CI: **red**, pre-existing, unrelated to these commits. `m1-ci.yml` "Apply migrations" exits
  **127** with `line 3: -f: command not found` — the step's `\` continues onto only the first
  `-f`, so the second `-f …0002_projects_data.sql` runs as its own command. `main` runs from
  2026-12-15 fail on the same step. Fix = 2 lines (drop the stray backslash / put both `-f`
  on one continued command). Does not affect the deploy.

## 1. Neon branch rehearsal (recommended, zero risk to prod)

Neon branches are copy-on-write clones of the database.
1. Create a branch of the prod branch (Neon console → Branches → New branch).
2. Point a scratch backend at that branch's connection string, run
   `node-pg-migrate -m ../../04_DATABASE/migrations up` — expect **only 0064 + 0066** to apply.
3. Verify: `pgmigrations` = 70 rows ending `0066_vendor_admin_console_reads`; the three
   `vendor_admin` read grants present; `access.manage` on `admin` / `school_admin` /
   `super_principal`; `students` still 408.
4. Log in as the demo sub-vendor and confirm the 7 previously-404 vendor routes now answer
   200 (`overview`, `projects`, `quotes`, `proofs`, `dispatches`, `tickets`, `my-orders`), plus
   `/vendor/students/:id/collection-workflow` stops 500-ing.
5. Delete the branch. Prod is untouched throughout.

**Prerequisite (blocking):** this machine has no Neon API key and no `neonctl`. Either install
`neonctl` + API key, or do step 1–5 from the Neon web console.

## 2. Prod migration apply (only after §1 is green AND the owner says go)

- Order: **0064 first, then 0066**.
- Runner against the prod `DATABASE_URL`, or `psql -f` each file — same effect.
- Both files are idempotent (`ON CONFLICT DO NOTHING`), so a partial failure is re-runnable.
- No ad-hoc SQL on prod beyond these two files.
- Rollback: the exact revert SQL is in each file's header (0064:
  `DELETE FROM role_permissions … ; DELETE FROM permissions WHERE key='access.manage';`).

## 3. Backend deploy

- `railway up` for the backend service with `--no-gitignore` (the migrations chain is
  gitignored; without the flag the deploy silently omits it — the origin of the current drift).
- Verify: `/health`, the 7 vendor reads 200, and mobile `collection-workflow` no longer 500.
- Rollback: redeploy the previous build; data is unaffected (both migrations are additive).

## 4. Web + Flutter deploys

- Web service first, then Flutter web.
- Verify the 23 sub-vendor routes render real tables (no sample rows), and the two fixed pages
  (designstudio, settings) show the honest states.

## 5. Explicitly out of scope (owner decisions)

- `/audit` stays **locked** (platform scope; opening it leaks cross-tenant data).
- The 3 `auditor_*` rows in prod — leave, or a separate owner-approved cleanup.
- CI workflow fix — 2 lines, independent of the deploy.

## 6. Status: PLAN ONLY. Nothing in this document has been executed.
