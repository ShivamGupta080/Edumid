# EdumID — Four-Day Blockers Register

> Each blocker: ID · description · evidence · impact · status · owner-decision needed (do NOT invent).

| ID | Blocker | Evidence | Impact | Status | Decision needed |
|---|---|---|---|---|---|
| **B4** | PostgreSQL child backend `0xC0000142` (STATUS_DLL_INIT_FAILED) — cluster starts, reaches "ready to accept connections", then a child dies ~45 s later and shuts down | `C:/Users/shiva/AppData/Local/pg/pg.log` (2026-12-02 20:15–20:18): "server process (PID 13388) was terminated by exception 0xC0000142"; VC runtime present in `C:\Windows\System32`; minimal-PATH `pg_ctl` start still crashes; last clean shutdown 2026-11-29 | All DB-backed live verification (e2e, API-200, integration) | **ACTIVE — no safe fix found** | Env fix (AV/Windows/VC-runtime change between Nov-29 and Dec-2); isolated-test fallback used |
| **B5** | Direct checkout — no school-owned order flow; `/public/checkout` creates a NEW retail client (wrong model); `client_orders` doesn't exist | audit §13; `/public/checkout` `public.service.ts:82-256` | M3/M4 commerce | **Deferred — architecture approved in directive §10** | OD-3 GST (config default), OD-4, OD-5 C75, R-3 webhook correlation |
| **B2** | D-014 session policy — values not finalized; C61/C62 baseline | `Reports/PreM1_Review/02_D014_Session_Policy_Review.md` | Session/token finalisation | **Isolated — values stay configurable** | OD-2 (do not invent values) |
| **B3** | Live GPS / background location — C75 privacy NOT approved | directive §19; C75 | Transport live tracking | **Stay disabled** | C75 legal/privacy approval |
| **GST** | D-005 GST treatment on client orders — CA validation | readiness report §6 | B5 money model | **Isolated — config default** | CA (external) |
| **R-1** | `approve-correction` / `reject-correction` — workflow/permission NOT confirmed | spec §2.1/2.2 | Attendance corrections | **UNCERTAIN — do not invent** | R-1 owner ruling |
| **R-2** | `delegate` — permission model NOT confirmed (`proof.delegate` vs new table) | spec §2.3; `delegations` table exists (0012) | Delegation | **UNCERTAIN — do not invent** | R-2 owner ruling |
| **R-3** | Razorpay webhook link-id vs pay-id correlation — capture flagged `NO_PAYMENT_INTENT` | `public.service.ts:161-166` | Payment confirmation | **Recorded gap** | R-3 owner ruling |
| **B1** | Demo commerce tables empty (0 rows) — honest-sample fallback until seeded | audit | Commerce LIVE proof | **Data-ops, not code** | Seeding decision |

## Non-finality
No blocker is resolved here. Each is isolated; independent development continues. None is silently resolved or invented.
