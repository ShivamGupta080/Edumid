# Principal App — Blockers & Decisions

## External blockers (explicit; never misreport as done — Command §6/§16)
- **B1 — demo commerce tables empty**: `print_orders`/`quotes`/`shipments`/`invoices`/
  `reprint_requests`/`forms` have 0 rows in the demo DB. The screens are wired + endpoints return
  200, so they show an honest sample fallback until seeded. Seeding is data-ops, not app code.
- **B2 — D-014 session policy under review**: do NOT invent or finalize session values
  (owner constraint in the delivery command).
- **B3 — live GPS movement**: transport map + `transport_drivers`/`driver_locations` (migration
  0026) + endpoints are built; continuous movement needs a real driver app or GPS simulator feeding
  fixes. Map is functional; live movement is a feed dependency.
- **B4 — Postgres `data` cluster crash (0xC0000142)**: the portable cluster at
  `C:/Users/shiva/AppData/Local/pg/data` (port 5433) starts ("ready to accept connections") then a
  child backend process dies with `STATUS_DLL_INIT_FAILED (0xC0000142)` on connection. Backend on
  :3000 cannot serve DB-backed routes while the cluster is down. Code writing continues; live
  end-to-end testing is blocked until the cluster recovers (Windows DLL/AV or process-env issue).

## Decisions honored (latest approved owner decision wins — Command §2)
- PostgreSQL approved. Flutter approved (existing-repo audit done).
- **Class deletion = FINAL owner policy**: soft-delete only when 0 active students; students never
  auto-deleted or auto-reassigned; restore preserves original id; students independent lifecycle.
- Assignment scope = Principal App only (no other role apps).

## Open / unresolved (flag, do not invent)
- If a prototype screen is missing/corrupted/ambiguous, record the exact file+screen here and do
  not invent its contents (Command §3).

## Traceability
Trackers in this folder are the single source of truth for progress. Resume from the first
incomplete item in MASTER_PROGRESS.md.