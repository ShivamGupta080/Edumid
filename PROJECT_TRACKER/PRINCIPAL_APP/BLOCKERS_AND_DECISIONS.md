# Principal App — Blockers & Decisions (Prioritised Dependency Register)

> Single source of truth for Principal App blockers, in **priority + dependency order**.
> Status vocabulary: BLOCKED / READY / RESOLVED / NOT_APPLICABLE.
> Authorisation context: **RCN-12 Option 2 — Phase 1 NOT AUTHORIZED** (`OWNER_REVIEW_DECISIONS.md` §F). No implementation is authorised; B5 architecture is a proposal (`B5_CHECKOUT_ARCHITECTURE.md`).
> External blockers are never misreported as done (Command §6/§16).

## Priority-ordered register

| # | Blocker | Type | Depends on | Blocks | Status |
|---|---|---|---|---|---|
| **B4** | Postgres `data` cluster crash (`0xC0000142`) — portable cluster at `C:/Users/shiva/AppData/Local/pg/data` (:5433) starts ("ready to accept connections") then a child backend dies with `STATUS_DLL_INIT_FAILED (0xC0000142)`. Backend :3000 cannot serve DB-backed routes while down. | **ENVIRONMENTAL** (Windows DLL/AV/process-env; owner machine — NOT a code bug) | Windows DLL/AV/process-env on the owner host. Owner explicitly ruled **NO PostgreSQL recovery** this engagement (§E). | All **live end-to-end verification** (e2e suite, API-200 proofs, the `62/62` re-run). Code-writing + read-only audit are NOT blocked. | **BLOCKED** — deferred by owner; recovery out of scope this engagement |
| **B5** | Checkout is a NEW direct-order concept — prototype cart→address→bill→pay→done (`PR_ecPlaced={id,total,eta}`); backend has NO direct-order model (`print_orders` is project/quote-tied; `commerce/` exposes only read-only `client/orders\|quotes\|shipments` + `forms`). | **MISSING FEATURE + owner decisions** | Owner decisions **D-A…D-F** (`B5_CHECKOUT_ARCHITECTURE.md` §11); **D-A (GST) externally blocked on D-005 (CA)**; PRS §26 amendment (D-F); Phase 1 authorisation. | The 4 checkout interactions (`PR-ec-place`/`PR-ec-pay`/`PR-ec-save-address`/`PR-ec-step`) + a real order-create path. | **BLOCKED** — architecture proposal COMPLETE (`B5_CHECKOUT_ARCHITECTURE.md`); build pending owner approval + Phase 1 auth |
| **B2** | D-014 session policy under review — do NOT invent or finalise session values (owner constraint). | **OWNER DECISION (open)** | Owner | Session-token/config finalisation anywhere in the app. | **BLOCKED** — values stay configurable/provisional |
| **B1** | Demo commerce tables empty — `print_orders`/`quotes`/`shipments`/`invoices`/`reprint_requests`/`forms` have 0 rows. Screens wired + endpoints return 200 → honest sample fallback. | **DATA-OPS** (seeding, not app code) | A healthy DB (B4) + a seed decision. Owner ruled **NO DB seeding** this engagement (§E). | Visual "live-data" proof only; wiring already proven by 200 + green build. | **BLOCKED** — deferred by owner |
| **B3** | Live GPS movement — transport map + `transport_drivers`/`driver_locations` (migration 0026) + endpoints built; continuous movement needs a real driver app or GPS simulator feeding fixes. | **EXTERNAL FEED** | A driver app / GPS simulator. | Live-movement demo only; the map is functional. | **BLOCKED** — feed dependency |

## Resolved this engagement

| # | Item | Resolution |
|---|---|---|
| **RCN-12** | Phase 1 authorisation conflict (27-Nov "authorised" record vs 02-Dec "NOT AUTHORIZED" policy) | **RESOLVED — Option 2: Phase 1 NOT AUTHORIZED** (owner, 02 Dec 2026, final). Existing implementation **preserved untouched**. See `OWNER_REVIEW_DECISIONS.md` §F. Canonical corrections to `PROJECT_STATUS.md` + `m1-foundation-design.md` are **proposed patches F-1/F-2 only**, pending amendment-batch approval. |

## Decisions honoured (latest approved owner decision wins — Command §2)

- PostgreSQL approved. Flutter approved (existing-repo audit done).
- **Class deletion = FINAL owner policy (D-022 proposed):** soft-delete only when 0 active students; students never auto-deleted or auto-reassigned; restore preserves original id; students independent lifecycle. Implementation verified (`deleteClass`/`restoreClass`, migration 0027); **automated e2e tests still MISSING** (gap — `OWNER_REVIEW_DECISIONS.md` §A.3/A.5).
- **RCN-12 Option 2:** Phase 1 NOT authorized; existing M1–M7 preserved untouched.
- Assignment scope = Principal App only (no other role apps).
- **62/62 backend e2e PASS** was **owner-developed**; the original execution result requires original evidence; the later PostgreSQL-dependent (B4) failed rerun does **not** independently disprove it. Authorship + claim preserved.

## Open / unresolved (flag, do not invent)

- If a prototype screen is missing/corrupted/ambiguous, record the exact file+screen here and do not invent its contents (Command §3).
- **Owner decisions required before ANY implementation:** see `IMPLEMENTATION_ROADMAP.md` (§"Owner decisions required") and `B5_CHECKOUT_ARCHITECTURE.md` §11 (D-A…D-F). GST (D-A / D-005) is externally blocked on the CA.

## Traceability

Trackers in this folder are the single source of truth for progress. Resume from the first incomplete item in `MASTER_PROGRESS.md`.