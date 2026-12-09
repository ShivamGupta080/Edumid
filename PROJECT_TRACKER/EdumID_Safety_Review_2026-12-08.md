# EDUMID — SAFETY REVIEW (2026-12-08, PRIORITY RESET)

Owner instruction: priority reset. Step 1 = safety review (read-only; nothing deleted/restored/committed by this review). Step 2 = build mobile-first, wiring screens whose backend endpoints already exist.
Directive: `EdumID_Hermes_Master_Directive.md` (TOP AUTHORITY). SHA-256 recorded + verified.

---

## 0. DIRECTIVE INTEGRITY (§17.1)

| Item | Value |
|---|---|
| Path | `D:\EDUMID\EdumID_Hermes_Master_Directive.md` |
| Lines | 708 (was 589; owner added §16 + §17 on 2026-12-08) |
| SHA-256 | `34496ee672ada44020c6eb8b355a35741ec14b00b1b0896d8e8cb6e2bf54eeca` |
| Recorded in | `PROJECT_TRACKER/EDUMID_STATUS.md` (commit `a6b4057`, 2026-12-08) |
| Re-verified this run | YES — recomputed, identical. File NOT edited/moved/renamed/deleted. |
| Never rebuild from memory | Per owner instruction + §17.1. |

---

## 1. GIT STATUS FILE TABLE (Step 1a)

38 entries total: **7 modified, 31 untracked**. Read-only review; none touched by this review.

### 1.1 Modified (7)

| File | Who / when / why | Path Map? | Secrets / real data? | Recommendation |
|---|---|---|---|---|
| `02_DESIGN/Mobile_Design/teacher_app_prototype.html` (+504/−15) | **Owner**, in-flight prototype edit (teacher app). NOT mine. | YES — but `02_DESIGN` is **read-only** (§17.2) | No secrets/data | **DO NOT TOUCH.** §17.2 read-only; `git diff -- 02_DESIGN` must stay owner-only. Teacher wiring deferred until this lands. |
| `03_SOURCE_CODE/backend/pnpm-lock.yaml` (+287/−295) | Unknown; a `pnpm install` regenerated it. **`overrides` block DELETED** (multer≥2.5.0, body-parser≥1.20.9, file-type≥21.3.1, lodash≥4.18.1, qs≥6.16.1 — dependency-security pins) + `@nestjs/common` peer spec changed (supports-color removed). | YES — lock file (Path Map: edit only via package-manager commands) | No secrets | **FLAG — SECURITY-RELEVANT.** Removing those overrides drops vulnerability pins. NOT my change; do not commit blindly. Investigate + likely restore (needs owner awareness before any commit). |
| `03_SOURCE_CODE/mobile/.metadata` | Flutter tooling (analyze/test runs regenerate it). | YES — env artifact | No | Ignore / propose `.gitignore`. Not mine. |
| `07_AI_AGENTS/Reports/Phase1/M8_PERFORMANCE_BENCHMARK.md` | Unknown; Phase 1 report. | YES (reports) | No | Leave. Phase 1 = unauthorized (§1.6). Read-only. |
| `PROJECT_TRACKER/PRINCIPAL_APP/BLOCKERS_AND_DECISIONS.md` | Principal-app lane (parallel worker / owner). | YES (tracking) | No | Leave — parallel-lane tracker; adjudicate before touching. |
| `PROJECT_TRACKER/PRINCIPAL_APP/BUTTON_INTERACTION_INVENTORY.md` | Same. | YES | No | Leave (parallel lane). |
| `PROJECT_TRACKER/PRINCIPAL_APP/MASTER_PROGRESS.md` | Same. | YES | No | Leave (parallel lane). |
| `PROJECT_TRACKER/PRINCIPAL_APP/PROTOTYPE_COMPLIANCE.md` | Same. | YES | No | Leave (parallel lane). |

### 1.2 Untracked (31)

| File | Who / when / why | Path Map? | Secrets / real data? | Recommendation |
|---|---|---|---|---|
| `03_SOURCE_CODE/backend/migrations_chain/` (39 files: 0001..0039_school_access.sql) | Migration chain. **UNTRACKED**, yet it is the **production deploy migration source** — `nixpacks.toml` runs `node-pg-migrate -m ./migrations_chain up` on Railway. Diverges from tracked `04_DATABASE/migrations/` (has `0039_school_access.sql` but NOT `0039_gate_scans.sql`; tracked chain has `0039_gate_scans.sql`, NOT `0039_school_access.sql`). | YES (migrations) | No | **FLAG — CRITICAL (§17.8 no duplicate; §17.4 no delete).** Two migration locations, two different `0039_` files, prod applies from the UNTRACKED one. A fresh Railway build may not carry `migrations_chain` → migrations step could fail or apply a divergent chain. Needs an owner decision on the canonical location. Do NOT delete. Recommend: consolidate to `04_DATABASE/migrations/` + point `nixpacks.toml` at it (owner approval), or track `migrations_chain` and reconcile `0039_`. |
| `03_SOURCE_CODE/backend/nixpacks.toml` | Railway deploy config. | YES (deploy) | No | Leave. §17.3.5 — no deploy without owner approval + rollback plan. |
| `03_SOURCE_CODE/backend/photo-worker/test_orig.jpg` (10.9 KB, 600×800 JPEG) | Photo-worker test fixture. **VERIFIED by vision: synthetic placeholder** (flat gray bg + single peach-orange circle). | YES | **NO PII** (verified synthetic) | Safe test fixture. Keep. |
| `03_SOURCE_CODE/backend/scripts/gps-simulator.mjs` (3.2 KB) | GPS demo stand-in. Logs in as demo principal and POSTs a moving GPS fix for demo drivers d1/d2 to the REAL endpoint `POST /transport/locations` every 5s. Hardcoded default `EdumidDemo@123` (demo credential, env-overridable via `DEMO_PASSWORD`). | YES | Demo credentials only (NOT prod). Writes `driver_locations` rows (demo tenant). | **FLAG §17.8** — "No GPS simulator or tracking code (live tracking is Phase 2 and BLOCKED_SCOPE)." Writes to live DB (demo tenant). Remove with owner approval; do not run. |
| `03_SOURCE_CODE/backend/shared_catalog.js` | Shared EDUM_CATALOG (canonical catalog; memory references it). | YES | No | Leave. |
| `03_SOURCE_CODE/mobile/android/java_pid7072.hprof` (**420 MB**) | JVM heap dump (gradle/flutter crash, Dec 6 23:21). | YES — but junk artifact | No student data (build-process heap), 420 MB junk | **FLAG §17.8** — memory dump. Remove from working tree ONLY with owner approval + add to `.gitignore`. |
| `03_SOURCE_CODE/mobile/web/` | Flutter web build output. | YES (generated) | No | Ignore / `.gitignore`. |
| `02_DESIGN/Mobile_Design/school_vcard_builder.js`, `vcard_designs.js` | Prototype/design helpers. | YES — `02_DESIGN` read-only | No | Leave (read-only zone). |
| `02_DESIGN/Web_Console/RESEARCH_DESIGN_STUDIO_VDP_v1_GAP.md`, `RESEARCH_FIELD_REGISTRY_AND_GALLERY_GAP.md`, `RESEARCH_UI_BLUEPRINT_v21_GAP.md` | Research gap docs. | YES — read-only | No | Leave. |
| `02_DESIGN/Web_Console/school_vcard_builder.js`, `vcard_designs.js`, `vn_extract_check.js` | Design helpers. **DUPLICATE** of `02_DESIGN/Mobile_Design/*` vcard files. | YES — read-only | No | **FLAG §17.8** — duplicate copies in two folders; ask which is canonical. Leave for owner. |
| `07_AI_AGENTS/Reports/Reconciliation/` | Reconciliation reports. | YES (reports) | No | Leave. |
| `07_AI_AGENTS/Reports/Security/GITLEAKS_INITIAL_SECURITY_AUDIT.md` | Security audit report. | YES | No | Leave (audit doc). |
| `07_AI_AGENTS/Reports/TRANSPORT_ACCOUNTANT_READINESS_AUDIT_2026-12-04.md` | Readiness audit. | YES | No | Leave. |
| `07_AI_AGENTS/Reports/Toolchain/` | Toolchain reports. | YES | No | Leave. |
| `96_HOUR_FINAL_COMPLETION_AUDIT.md` (repo root) | Completion audit. | **NO** — outside Path Map write zone (root). | No | **FLAG** — outside the write zone; leave; do not move. |
| `EdumID_Hermes_Master_Directive.md` (repo root) | The directive (owner's attachment, restored). | SPECIAL (top authority, not Path Map) | No | **NEVER edit/move/rename/delete** (§17.1). SHA-256 recorded. |
| `PROJECT_TRACKER/PRINCIPAL_APP/B5_CHECKOUT_ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `OWNER_REVIEW_REPORT.md`, `PRINCIPAL_APP_FINAL_DEVELOPER_SPECIFICATION.md`, `PRINCIPAL_FULL_SCOPE_246_INTERACTION_AUDIT.md`, `PRINCIPAL_IMPLEMENTATION_READINESS_REPORT.md` | Principal-app docs (parallel lane). | YES | No | Leave (parallel lane). |
| `PROJECT_TRACKER/TRANSPORT_ACCOUNTANT_READINESS_AUDIT.md` | Readiness audit. | YES | No | Leave. |
| `PROJECT_TRACKER/VERIFICATION/` | Verification evidence. | YES | No | Leave. |
| `PROJECT_TRACKER/prototype_fidelity_comparison.html` | Fidelity comparison. | YES | No | Leave. |

**Nothing in the working tree contains prod credentials or real student PII** (test_orig.jpg verified synthetic; the only credential is the demo `EdumidDemo@123` default inside `gps-simulator.mjs`, which is the demo login, not prod).

---

## 2. ENVIRONMENT MAP (§17.3)

| Environment | Backend base URL | Database | Real school/student data? | What my earlier tests/probes wrote |
|---|---|---|---|---|
| Local | `http://localhost:3000/api/v1` (and `http://192.168.29.233:3000/api/v1` for device) | `postgres://edumid:****@localhost:5433/edumid` (PG :5433) | **UNCONFIRMED / treat conservatively.** Holds demo tenant DEMO100 (GVPS-1102) + 11 `@demo.edumid` users + ~1661 student rows. Demo school/creds are clearly demo; the 1661 count may be bulk seed or real — **per §17.3.1 "if you cannot tell, treat as real."** | Access-governance E2E (restrict/activate a demo parent on :5433 — wrote `users.status` + `sessions.revoked_at`, demo tenant); access list + reprint GET (read-only); reprint school-approve with bogus id (404, no mutation). **These wrote to the shared dev DB (demo-tenant rows) — §17.3.2 non-compliant in strict reading** (no separate test DB); low risk (demo tenant) but must use a dedicated test DB going forward. |
| Hosted / "live" | `https://edumid-production.up.railway.app` | Railway-managed `DATABASE_URL_UNPOOLED` (NOT in repo — Railway env) | **LIKELY REAL.** Public `POST /auth/signup/school` allows real schools to sign up; demo users (`11 @demo.edumid` + DEMO100) also live there (logins verified). **Treat as real data. NEVER write.** | None (read-only logins/health only, prior runs). |
| Config backup | — | `.env.backup-before-neon-20261205-042936` → same localhost:5433 | Config backup | None. |
| Template | — | `.env.example` → `localhost:5432/edumid` | Template | None. |

**Conclusion:** No dedicated, safe test database exists. The local `:5433/edumid` is the shared dev/demo DB (contains demo data but also an unconfirmed ~1661 student rows — treat as possibly real per §17.3.1). Prod (Railway) may hold real school signups — treat as real.

Per the owner's Step-1 instruction ("If no safe test database exists, do no database-writing work, ask me once, and continue with client-only work"): **Step 2 will be CLIENT-ONLY (wiring screens to already-existing endpoints + widget tests with mocked API). No DB-writing E2E until a safe test DB is confirmed.** The question "is there a safe test database, or should we create one?" is queued once for the owner.

---

## 3. OWNER DECISIONS (Step 1c) — recorded with owner's own words + date

| Decision | Owner's words (quoted) | Date | Status |
|---|---|---|---|
| F-01/F-04 extra routes + storefront/design-library | "**APPROVED** — the routes/screens are in-scope." | 2026-12-07 | RESOLVED (5 items added to frozen denominator; F-05 fidelity restoration done) |
| F-03 mobile-first C22 | "**Keep mobile-first (C22)** — no separate web console build for these roles. Web access is via the `/school/*` data console." | 2026-12-07 | RESOLVED (3 web-surface rows OUT OF SCOPE; denominator 40→37) |
| D-01 divergent migration | "**DELETE.**" (the untracked divergent file removed; rollback backup + sha256 recorded) | 2026-12-07 | RESOLVED |
| D-03 gate_scans (C16) | "**BUILD the `gate_scans` table.**" (migration 0039 applied; service persists; live E2E 201 `persisted:true`) | 2026-12-07 | RESOLVED |
| D-04 /internal-admin aggregates | "**BUILD** the admin-scope aggregate endpoint." | 2026-12-07 | RESOLVED (build authorized; GET /admin/aggregates implemented) |
| CRON interval | "**2h interval cron.**" (job `2163c72c3da9` "EdumID continuation run (2h)" created) | 2026-12-07 | RESOLVED — this is the schedule to use (§17.9) |
| §13.3 all roles backend build | "**all roles below are authorized for backend build now**" (Owner, Super Admin, Main/Sub Vendor, Principal, VP, Teacher, Photographer, Designer, Production Mgr, Machine Operator, Accountant (web only), Student, Parent, Driver (no GPS)) | 2026-12-07 | RECORDED — in-scope for backend build; limits (Accountant web-only, Driver no-GPS) still apply |
| GATE-1 principal wiring | "**1**" (authorize principal app wiring; RCN-12 Option 2 overridden) | 2026-12-08 | RECORDED — principal app wiring authorized |
| Cross-campus C22 (multi-campus consolidated) | "Multi-campus consolidated view is NOT a Principal feature" (per §16.4 cross-campus question remains OPEN — see below) | 2026-12-07 | RECORDED (principal). §16.4 cross-campus scope for Owner/SP/School/Coordinator still OPEN. |

**OPEN / NOT-YET-ANSWERED (queued for owner — NOT recorded as decisions):**
- §16.4.1 Accountant mobile in scope? (PRS may be web-only — 3 accountant banners).
- §16.4.2 Cross-campus access — what may Owner/SP/School/Coordinator see?
- §16.4.3 Vendor social/share features in scope now or later?
- §17.10 Phase 1 / Phase 2 definitions + current phase (live tracking stays blocked until answered).
- **Safe test database** — does one exist, or create one? (queued once per Step-1 instruction).

**Nothing above is PROVISIONAL** — every recorded decision has the owner's quoted words + date from `PROJECT_TRACKER/DECISION_REGISTER.md` / the directive. The OPEN items are explicitly not counted as decisions.

---

## 4. SUMMARY OF RISKS (for the owner)

1. **CRITICAL — migration divergence + untracked prod migration source:** `03_SOURCE_CODE/backend/migrations_chain/` (untracked) is what `nixpacks.toml` applies on Railway, but it diverges from tracked `04_DATABASE/migrations/` (two different `0039_` files). Needs one owner decision on the canonical location. Nothing deleted.
2. **SECURITY — pnpm-lock overrides removed:** `overrides` block (multer/body-parser/file-type/lodash/qs vulnerability pins) deleted from `03_SOURCE_CODE/backend/pnpm-lock.yaml`. Investigate + likely restore before any commit.
3. **§17.8 hygiene:** `java_pid7072.hprof` (420 MB heap dump) + `gps-simulator.mjs` (GPS simulator code) + duplicate vcard JS files (two folders) — all need owner-approved cleanup; none deleted by this review.
4. **§17.3 data safety:** no dedicated safe test DB. Local `:5433/edumid` (demo data + unconfirmed ~1661 students, treat as possibly real) and prod Railway (public signup → possibly real schools) both excluded from DB-writing probes. Step 2 = client-only.
5. **02_DESIGN is dirty** (owner's teacher prototype +504/−15) — respected, untouched (§17.2).

**This review is READ-ONLY.** No file was deleted, restored, committed, or edited by this review except writing this document.
