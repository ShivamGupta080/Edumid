# EDUMID — DEPLOYMENT REQUEST (owner-gated; this document deploys nothing)

**Prepared by:** Hermes scheduled run 86, 2026-12-12 03:1x IST
**Directive basis:** Master Directive §21.3(3) — "Prepare one Deployment Request for the owner: add 0038 (and any later migration) to production `migrations_chain/` **first**, then deploy the Phase B code. The reverse order causes a 403 regression on production."
**Status:** REQUEST ONLY — awaiting owner authorization. No migration applied, no code deployed, no branch/prod operation performed by this run (guardrail §1.10 + cron no-prod-op rule).

---

## 1. Why this request exists

The mobile role apps and the Phase-B backend code call routes that depend on the post-Phase-B permission keys and tables. The **production Railway backend** (`edumid-production.up.railway.app`) has NOT had migration 0038 or any later canonical migration applied, and has NOT had the current backend code deployed. A device build pointed at Railway therefore gets **403/404 on exactly the new routes** and shows "no endpoint" — this is the §21.3 hypothesis, now confirmed as an environment mismatch, not a missing implementation.

Additionally, three committed backend fixes are **live on prod only as 500s** until the current code is deployed:
- D-10 / D1 — reprint `:id` mutations 500 on a malformed id (owner fix `bfa9a35` + run-85).
- D-10 — corrections `sign-off` 500 on a malformed id (run-85b, commit `2c03340`).
- D-11 — proofs `sign-off` / `bulk-sign-off` 500 on a malformed id (run-85b, commit `2c03340`).

Deploying the current backend code WITHOUT the migrations first = the 403 regression §21.3(3) warns about (new code queries permission keys / tables that do not exist on prod yet).

## 2. Required order (MIGRATIONS FIRST, then code)

1. **Add migrations 0038–0053 to production `migrations_chain/`** (the Railway deploy gate), in ascending order, exactly as committed in the canonical chain `04_DATABASE/migrations/`.
2. **Apply them to the production database** (the Railway migrations_chain replay).
3. **Only then deploy the current backend code** (svc `edumid-m1`) so the running process matches the migrated schema.
4. Deploy the web console (`edumid-web-production.up.railway.app`) — no schema dependency, can follow the backend.
5. Re-run the §21.3(1) endpoint preflight against prod to confirm the new routes return 200/403/404 (not 500).

Deploying in the reverse order (code before migrations) produces a **403 regression** on production — the exact failure §21.3(3) and the backend report warn about.

## 3. Migrations prod is missing (canonical `04_DATABASE/migrations/`, 0038→0053)

All 16 are additive/idempotent by project convention (each is committed and applied to the local :5433 verification DB). Rollback notes are per-migration in-file.

- 0038_school_signup_requests.sql — school signup requests routed to Main Vendor (owner ruling 2026-12-05)
- 0039_gate_scans.sql — gate_scans table (owner D-03 BUILD decision)
- 0040_super_principal_proof_delegate.sql — Super Principal `proof.delegate` (§20.6 parity)
- 0041_phase1_roles_p1_1.sql — SP `attendance.override` + VP `coordination.view`
- 0042_correction_teacher_fault.sql — `correction_requests.fault_party` (P1-2 teacher-fault chain)
- 0043_phase1_p1_3_photo_gate_settings.sql — `students.print_release_status` + `student.card.send_print` key (P1-3 hard send-to-print gate)
- 0044_delivery_receipt_recipient.sql — `delivery_receipts.recipient_name/.recipient_role`
- 0045_shipment_student_scope.sql — `shipments.student_id`
- 0046_phase1_p1_4_student_module.sql — `class_timetable` + `student_documents` (P1-4)
- 0047_phase1_p1_5_driver_trip_gps.sql — `driver_consents`/`trips`/`trip_locations`/`student_transport_assignments` (P1-5 safeguards)
- 0048_school_admin_student_view.sql — `student.view` → school_admin
- 0049_school_admin_school_wide_grants.sql — school_admin staff.view/report.view_scoped/student.create
- 0050_permissions_catalog_fill.sql — permissions catalog fill
- 0051_campus_cross_read_owner_sp.sql — Owner/SP cross-campus READ (ODR-3 design)
- 0052_staff_school_wide_read_keys.sql — staff school-wide READ keys (owner 9-Dec decision #3, option A PROMOTE)
- 0053_users_profile.sql — `users.profile` JSONB (Teacher/Staff profile)

## 4. What stays OUT of scope for this request

- No live-GPS activation (PRS C75 / B3 legal-privacy gate) — migration 0047 builds the safeguard tables only; real continuous GPS stays excluded.
- No Razorpay live keys (P17) — demo honest-block until the owner provides `RAZORPAY_KEY_ID`/`SECRET` + webhook.
- No real student data / no production data dump — synthetic/demo only (guardrail 1.9).
- This run does NOT execute the deploy. Deployment is an owner-gated production operation (§1.10).

## 5. Owner decision needed

Reply with authorization to proceed in the §2 order, or adjust the scope. Until then, the local `:3000` backend (verified, migrations applied) remains the test target and prod stays as-is.

**Prepared as a request only — no deploy performed.**