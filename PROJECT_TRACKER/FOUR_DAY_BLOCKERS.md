# EdumID — Four-Day Blockers Register

> Each blocker: ID · description · evidence · impact · status · owner-decision needed (do NOT invent).

| ID | Blocker | Evidence | Impact | Status | Decision needed |
|---|---|---|---|---|---|
| **B4** | ✅ **RESOLVED 2026-12-03** — PostgreSQL child backend `0xC0000142` (STATUS_DLL_INIT_FAILED) | Root cause: **`pg_ctl` spawn** starts the postmaster with an env/working-dir that breaks the **child backend's DLL resolution** on first connection (postmaster reaches "ready", child crashes 0xC0000142 on connection). NOT a data issue, NOT a VC-runtime version mismatch (postmaster loads 14.38 fine), NOT Defender, NOT config. **Fix: start via direct `postgres.exe`** (`postgres.exe -D <pgdata> -p 5433`), never `pg_ctl` | None — DB-backed verification now works | **RESOLVED** | Recipe in `start-pg.bat` / `start-pg.sh` + `FOUR_DAY_EXECUTION_MASTER.md` §B4 |
| **B5** | Direct checkout — no school-owned order flow; `/public/checkout` creates a NEW retail client (wrong model); `client_orders` doesn't exist | audit §13; `/public/checkout` `public.service.ts:82-256` | M3/M4 commerce | **Deferred — architecture approved in directive §10** | OD-3 GST (config default), OD-4, OD-5 C75, R-3 webhook correlation |
| **B2** | D-014 session policy — values not finalized; C61/C62 baseline | `Reports/PreM1_Review/02_D014_Session_Policy_Review.md` | Session/token finalisation | **Isolated — values stay configurable** | OD-2 (do not invent values) |
| **B3** | Live GPS / background location — C75 privacy NOT approved | directive §19; C75 | Transport live tracking | **Stay disabled** | C75 legal/privacy approval |
| **GST** | D-005 GST treatment on client orders — CA validation | readiness report §6 | B5 money model | **Isolated — config default** | CA (external) |
| **R-1** | `approve-correction` / `reject-correction` — workflow/permission NOT confirmed | spec §2.1/2.2 | Attendance corrections | **UNCERTAIN — do not invent** | R-1 owner ruling |
| **R-2** | `delegate` — permission model NOT confirmed (`proof.delegate` vs new table) | spec §2.3; `delegations` table exists (0012) | Delegation | **UNCERTAIN — do not invent** | R-2 owner ruling |
| **R-3** | Razorpay webhook link-id vs pay-id correlation — capture flagged `NO_PAYMENT_INTENT` | `public.service.ts:161-166` | Payment confirmation | **Recorded gap** | R-3 owner ruling |
| **B1** | Demo commerce tables empty (0 rows) — honest-sample fallback until seeded | audit | Commerce LIVE proof | **Data-ops, not code** | Seeding decision |
| **R-4** | Reprint approval **code-vs-PRS conflict** — prototype/UI claims C25 "Student → Teacher → Principal final approval"; backend **C38/C57** makes the resolver the **vendor-side approver / Super Admin** (`isApprover` = super_admin/main_vendor/vendor_admin/sub_vendor/production_manager), so **`school_admin` (Principal) is NOT the reprint approver** — raises (C31) and observes only | `reprint.service.ts` `isApprover`; P-141 subagent finding | M5 proof/production | **UNCERTAIN — honest-blocked in app (no fake approve); not papered over** | R-4 owner ruling (C25 vs C38/C57) |

## Non-finality
No blocker is resolved here. Each is isolated; independent development continues. None is silently resolved or invented.
