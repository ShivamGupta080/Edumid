# EdumID ID Card Tracking — Audit Report

**Date:** 2026-12-10 · **Auditor:** Hermes (per `EdumID_ID_Card_Tracking_Hermes_Specification.md`)
**Mode:** Read-only audit first (§1.5), then approved-gap implementation. No new phase, no scope expansion.

---

## 1. Source of truth (approved prototype & governance)

- **Approved mobile tracker prototype:** `02_DESIGN/Mobile_Design/idcard_tracking/` — `idcard_tracking_final.html` (104 KB), `tracker_mobile.html` / `tracker_tablet.html` / `tracker_wide.html` (responsive). Stage/action model: `idcard_actions.js` (actions: sendprint, markdone, sendtransit, markdelivered, markreceived, reprint, requestedit, delete, photo, share), `idcard_data.js` (STAGES 1-8, STATUS 9, FILTERS 8).
- **Native port (live):** `03_SOURCE_CODE/mobile/lib/principal/principal_extras.dart` → `IdCardTrackerScreen` (references `tracker_mobile.html`); `principal_status_filter.dart` (StatusFilter → tracker routing).
- **Web console tracking pages:** `02_DESIGN/Web_Console/website/track.html`, `track-detail.html` (design artifacts; not wired to cardStage).
- **Governance:** `AGENTS.md`, `.hermes.md`, `05_USER_ROLES_PERMISSIONS.md` (18-role matrix), reprint docs `docs/reprint/` (workflow master, DB/API spec, role matrix, conflict report, readiness report), `docs/tracking/` (this file).
- **Feature spec:** `EdumID_ID_Card_Tracking_Hermes_Specification.md` (369 lines) — audit/verification target.

### Prototype stage model (source of truth)

| # | Stage (STAGES) | Status | Notes |
|---|---|---|---|
| 1 | Data Received | INCOMPLETE/NOPHOTO/COMPLETE/EDITSENT | data collection |
| 2 | Profile Edited | EDITSENT | correction |
| 3 | Photo Added | — | photo upload |
| 4 | Sent for Print | PRINTING | send-to-print |
| 5 | Printing Started | PRINTING | print release |
| 6 | Dispatched by Vendor | TRANSIT | dispatch |
| 7 | Delivered by Vendor | DELIVERED | delivered to school |
| 8 | Received at School | RECEIVED | school receipt (captures `receivedBy` name) |

**Filters (8):** All, Incomplete, Not Printed, Printing, Printing Done, In Transit, Not Received, Received.

---

## 2. Existing feature inventory (what exists)

### Backend modules & routes (all guarded)

| Module | Routes | Permission / Scope |
|---|---|---|
| `school` SchoolDataController | GET `/school/students`, PATCH/DELETE `/school/students/:id`, POST `/school/students/:id/photo`, POST `/school/students/:id/send-print`, POST `/school/students` (create), GET `/school/overview`, `/school/settings`, `/school/teachers` | `client` scope + `student.view` / `student.create` / `student.edit` / `student.soft_delete` / `student.photo.upload` / `student.card.send_print` |
| `school` SchoolProofController | POST `/school/proofs/:proofId/sign-off`, POST `/school/proofs/bulk-sign-off`, POST `/school/delegations`(+revoke/list) | `client` + `proof.approve` / `proof.delegate` |
| `school` SchoolAuditController | GET `/school/audit/cross-campus` | `client` |
| `school` SchoolAccessController | GET/POST `/school/access` (+restrict/deactivate/force-logout/activate) | `client` |
| `delivery` DeliveriesController | POST `/orders/:orderId/ready-for-dispatch`, POST `/orders/:orderId/dispatch`, GET `/orders/:orderId/shipments`, PATCH `/orders/shipments/:shipmentId/tracking`, POST `/orders/shipments/:shipmentId/receipt` | `vendor` + `dispatch.mark_ready` / `dispatch.record_courier`; receipt → `distribution.confirm` (school_admin/super_admin/super_principal/teacher) |
| `reprint` ReprintController | GET/POST `/reprint/rates`, POST `/reprint/:id/release-production`, POST `/reprint/evidence`, POST `/reprint`, POST `/reprint/:id/resolve`, POST `/reprint/:id/school-approve`, POST `/reprint/:id/cancel`, POST `/reprint/:id/bill`, GET `/reprint/report`, GET `/reprint` | `reprint.*` perms (school_approve: school_admin/super_admin/super_principal/vice_principal) |
| `cards` CardsController | GET `/cards/clients/:clientId/template`, POST `/cards/clients/:clientId/students/:studentId/card`, POST `/cards/clients/:clientId/students/cards/batch` | `vendor` |

### Database entities (verified live, demo :5433)

- `students` (17 cols) — id, client_id, class_id, admission_no, roll_no, full_name, profile, custom_fields, photo_asset_id, status, verified_at, timestamps, `print_release_status`, `sent_for_printing_by/at`.
- `classes` (9) — id, project_id, name, class_scope, timestamps.
- `projects` (9) — id, client_id, name, product_kind, status, timestamps.
- `print_orders` (11) — id, project_id, quote_id, order_no, version, status, confirmed_at, released_at, render_manifest_url.
- `production_jobs` (7) — **the production-batch entity**: id, print_order_id, status, released_at, reprint_id.
- `qc_records` (7) — id, job_id, failure_code, failed_qty, evidence, disposition, created_at.
- `shipments` (21) — full delivery model: dispatched_qty, pending_qty, received_qty, distributed_qty, status, channel_code, tracking_no, awb_no, courier_status, dispatch/delivered dates, receiver_type, parcel_details.
- `shipment_events` (8) — shipment event log (dispatch/in_transit/out_for_delivery/delivered/receipt/distribute/reported_issue).
- `delivery_receipts` (10) — level, action (confirm_full/confirm_partial/distribute/report_issue), qty_received, qty_distributed, issue_type, note, actor_id. **No recipient_name column (G1).**
- `design_proof_revisions` (10) — instance_id, revision, status (locked/printed), proof_json, data_ref, card_count, batch_no, locked_at/by.
- `project_design_instances` (11) — project_id, template_version_id, instance_revision, status, applicability.
- `reprint_requests` (29) — full reprint lifecycle: status, charge_responsibility, rate_source, unit_price, total_charge, billable, requester/approver, school_approve, evidence_ref, linked_order_id, linked_subbatch_id, correction_id, routing_target, cancel.
- `reprint_audit` — reprint status history (reprint_id, action, actor_id, from_status, to_status, detail). (Note: table is `reprint_audit`, NOT `reprint_status_history`.)
- `audit_events` (8) — actor_id, action, target, tenant, meta, request_id, created_at (cross-module audit).

### RBAC grants (verified live) — tracking-relevant

| Permission | Roles |
|---|---|
| `dispatch.mark_ready` | production_manager, super_admin |
| `dispatch.record_courier` | production_manager, staff, super_admin |
| `distribution.confirm` | school_admin, super_admin, super_principal, teacher |
| `receipt.confirm` | school_admin, super_admin, super_principal, vice_principal — **granted but NOT on any route** (receipt route uses `distribution.confirm`); orphaned grant, noted not a gap |
| `proof.approve` / `proof.delegate` / `proof.review` | school_admin/super_principal/vice_principal (+coordinator/teacher for review) |
| `report.view_scoped` | auditor_list, auditor_ok, school_admin, school_coordinator, staff, super_admin, super_principal, teacher, vice_principal |
| `reprint.approve` / `reprint.school_approve` | school_admin/super_principal (+vice_principal school_approve); `reprint_rates.set` main_vendor |
| `student.card.send_print` | school_admin, staff, super_principal, teacher, vice_principal |
| `student.view` / `create` / `edit` / `soft_delete` | school_admin/coordinator/teacher/vice_principal/super_principal/field_executive (+staff view) |
| `student.photo.upload` | parent, student (self-service) |

### Mobile tracker (live port)

- `IdCardTrackerScreen` — LIVE roster (GET `/school/students`), search, class dropdown (school-wide), sort, **5 per-student chips: Data / Photo / Proof / Print / Delivery** (C28 honest — derived, never fabricated). `principal_status_filter.dart` StatusFilterScreen routes "All Students" → IdCardTrackerScreen; 5 other status rows are honest-blocks (C25/C26 pipeline).
- `StudentDetailScreen` — detail + edit (PATCH `/school/students/:id`); no tracking timeline.

---

## 3. Gap list (implemented / incomplete / broken / missing / conflict / blocked)

### Implemented (verified, Phase 2)

- Per-student `cardStage` on `/school/students` — dataComplete, photoUploaded, sentForPrinting, proofApproved, deliveryReceived, all derived from real sources (`proof_approved` via design_proof_revisions; `delivery_received` via shipments). `productionCompleted` correctly ABSENT (no per-student production source — C28).
- Shipment/dispatch/receipt full workflow (delivery module): ready-for-dispatch → dispatch (partial) → tracking → receipt (confirm_full/confirm_partial/distribute/report_issue) → order close. Tenant isolation in getScopedOrder/getScopedShipment. Audit + shipment_events logged.
- Reprint full lifecycle (29-col reprint_requests + reprint_audit + rates + evidence + school-approve + bill). Backend spec 43 KB.
- Proof sign-off + delegation (school-proof). Cross-campus audit (school-audit).

### Incomplete / defective (approved scope) — **G1–G5 all IMPLEMENTED + verified this session**

- **G1 — Named recipient on school receipt.** Prototype `markreceived` captures `receivedBy`; spec §7/§13.C requires recipient name + role. `delivery_receipts` has no recipient_name; `confirmReceipt` doesn't capture it. → Additive migration + DTO + capture.
- **G2 — "Delivered to school" vs "Receipt confirmed" not distinct.** Mobile chip `deliveryReceived` conflates delivered+received (spec §2/§11/§13.C). Prototype stages 7 (Delivered) + 8 (Received). → Split into `deliveredToSchool` + `schoolReceiptConfirmed` (real derivations), mobile shows both.
- **G3 — No per-student tracking summary + timeline endpoint.** Spec §5/§9#2 requires "Fetch one student's tracking summary and timeline". Only PATCH/DELETE/photo/send-print exist for `students/:id`. → New read-only `GET /school/students/:id/tracking` (tenant-isolated) aggregating real events (proof lock, print send, production job, shipment events, receipts, reprint_audit).
- **G4 — Prototype stage filters on mobile tracker.** DONE (this session): `IdCardTrackerScreen._chips` now offers status (All/Active/Inactive) + real per-student stage filters (Incomplete / Not Printed / Delivered / Received), client-side on existing `cardStage` keys. Printing / Printing-Done / In-Transit deliberately omitted — production & transit have no per-student source (C28), so a per-student filter would be fabricated; documented, not a gap.
- **G5 — No exception queue endpoint.** Spec §9#10 requires exception queues (missing/damaged/misprinted). No listing endpoint. → New read-only `GET /school/tracking/exceptions` (report_issue receipts, tenant-isolated).

### Conflict — RESOLVED by owner (this session)

- **G7 — Per-student shipment-card relation / single-student shipment.** Spec §2 ("A shipment delivered to a school must not automatically mark every student card... Partial shipments... represented accurately") + §6 (shipment-card relation). **Owner ruling: ENABLE single-student shipment as an advance feature** (batch-wise + client shipping remain as-is). IMPLEMENTED: `shipments.student_id` (nullable; NULL = batch/client, set = single-student), dispatch accepts `student_id` (validated against the order's project, qty must be 1), and every per-student derivation (`students()`, `studentTracking()`, timeline shipment_events + delivery_receipts) scopes shipments via `(sh.student_id IS NULL OR sh.student_id = s.id)`. Verified live: a single-student shipment marks only that student (A delivered+received; B same class NOT); batch shipments still cover the whole class (no regression).

### Partial / documented (no action in this session)

- **G6 — Server-side pagination on `/school/students`.** Method returns full roster (no page/limit). Bounded per school; low priority. Documented, not a blocker.
- **G8 — Explicit production-batch create/reconcile endpoint.** `production_jobs` created via order release (orders service) + reprint release (`reprint.service.ts:592`). No standalone batch-reconcile route. Documented as covered by orders/reprint.
- **Orphaned `receipt.confirm` grant** — granted to school_admin/super_principal/vice_principal but no route uses it (receipt uses `distribution.confirm`). Noted, not a gap.

### Blocked (external, not buildable)

- None within the tracking feature. Live Railway deploy remains owner-gated (not requested).

---

## 4. Implementation plan (approved scope only)

1. **G1** — migration `ALTER TABLE delivery_receipts ADD COLUMN recipient_name text, ADD COLUMN recipient_role text` (additive, IF NOT EXISTS, in `04_DATABASE/migrations/`); ReceiptDto + capture in confirmReceipt (all actions).
2. **G2** — `school-data.service.ts` students() SELECT: add `delivered_to_school`, `school_receipt_confirmed` (real EXISTS subqueries); cardStage map → `deliveredToSchool`, `schoolReceiptConfirmed` (drop `deliveryReceived`); update `principal_extras.dart` chips → Delivered + Received; update card-stage spec + mobile tracker test.
3. **G3** — new `GET /school/students/:id/tracking` in SchoolDataController + SchoolDataService.studentTracking() (client-scoped; aggregates proof/print/shipment/receipt/reprint events chronologically).
4. **G5** — new `GET /school/tracking/exceptions` (client-scoped; report_issue receipts joined to shipment/order/project/student).
5. **G4** — mobile `IdCardTrackerScreen._chips` add prototype-aligned stage filters (Incomplete/Not Printed/Delivered/Received) client-side.
6. Verify: backend spec + `tsc` clean; mobile `flutter analyze` + `flutter test`; rebuild `dist` + restart :3000; live API verify (login principal → /school/students shows deliveredToSchool/schoolReceiptConfirmed honestly; /school/students/:id/tracking returns timeline; exceptions lists seeded issue if present). No prod deploy.

---

## 5. Evidence & commands (pre-change)

- Backend tracking spec: `./node_modules/.bin/jest school-data.card-stage --silent` → PASS 2/2.
- Backend type-check: `./node_modules/.bin/tsc --noEmit` → exit 0.
- Mobile tracker test: `/c/flutter/bin/flutter test test/principal_tracker_test.dart` → 4/4.
- DB live counts: design_proof_revisions 76 (all locked), shipments 120, print_orders 571, project_design_instances 76; demo chain seeded on project `36c062a8-5e41-495e-b873-ec6c7b517a0a` (3 students proof+delivery TRUE).
- Backend running `node dist/src/main.js` on :3000 (session proc_dceb971b7be3), health 200.

---

*Unresolved conflict recorded: **G7** (per-student shipment/receipt granularity) → owner ruling requested. All G1–G5 work is non-conflicting, prototype- and spec-aligned, within the ID-card tracking feature; no new phase started.*

---

## 6. Implementation & verification evidence (this session)

### Code changes
| Gap | Files | Change |
|---|---|---|
| G1 | `04_DATABASE/migrations/0044_delivery_receipt_recipient.sql`; `delivery.dto.ts` (ReceiptDto +recipientName/recipientRole); `deliveries.service.ts` (capture in confirmReceipt, all actions) | Named recipient stored on every school receipt |
| G2 | `school-data.service.ts` students() SELECT + cardStage map (`deliveredToSchool`, `schoolReceiptConfirmed`, drop `deliveryReceived`); `principal_extras.dart` chips → Delivered + Received | Delivered ≠ Received, both real-derived |
| G3 | `school-data.controller.ts` (GET `/school/students/:id/tracking`); `school-data.service.ts` studentTracking() | Per-student summary + chronological timeline (data_recorded, photo_uploaded, sent_for_print, proof_locked, printing_released, shipment_events, delivery_receipts, reprint_*) |
| G4 | `principal_extras.dart` `_chips` + `_filtered` | Stage filters Incomplete / Not Printed / Delivered / Received (real cardStage keys; production/transit omitted — C28) |
| G5 | `school-data.controller.ts` (GET `/school/tracking/exceptions`); `school-data.service.ts` exceptions() | Exception queue (report_issue receipts, tenant-isolated) |
| G7 | `04_DATABASE/migrations/0045_shipment_student_scope.sql`; `deliveries.service.ts` (DispatchDto + dispatch() validation/insert); `school-data.service.ts` (derivation + timeline scoping); exceptions student enrich | Single-student shipment (owner-authorized advance feature): `shipments.student_id` nullable; batch/client (NULL) covers class, single-student covers only that student |

### Tests & build (all re-run, all green)
- Backend `jest school-data.card-stage` → **PASS 3/3** (added G7 scoping-SQL test; G2 6-stage model).
- Backend `tsc --noEmit` → **exit 0**.
- Mobile `flutter test test/principal_tracker_test.dart` → **PASS 5/5** (added G4 filter test; card-stage test updated for 6-chip G2 model).
- Mobile `flutter analyze lib/principal/principal_extras.dart` → **no errors** (only pre-existing `info` style lints).

### Live runtime (local :3000, rebuilt dist + restarted)
- `GET /school/students` → all 3 demo students show `deliveredToSchool:true, schoolReceiptConfirmed:true` (distinct keys, real sources). No fabricated stage; `productionCompleted` correctly absent (C28).
- `GET /school/students/:id/tracking` → 200, full cardStage + timeline. Timeline aggregation proven by synthetic probe: inserting a `shipment_events(in_transit)` + `delivery_receipts(confirm_partial)` row for the demo shipment surfaced both events in the timeline (2 → 4 events) and flipped `schoolReceiptConfirmed`; synthetic rows deleted → timeline restored to 2. Aggregation sources (shipment_events, delivery_receipts) verified against the delivery e2e that populates them during the real lifecycle.
- `GET /school/tracking/exceptions` → 200 with tenant-scoped report_issue receipts (empty on demo data — no report_issue seeded; endpoint returns real matches when present).
- **G7 live proof (single-student shipment):** temp project+class+2 students (demo client) + a single-student shipment (student_id=A, delivered + confirm_full + dispatched event). `GET /school/students` → **A deliveredToSchool=true, schoolReceiptConfirmed=true; B (same class) both=false** — single-student shipment marks only that student. A's timeline included the `dispatched` event; B's timeline did NOT. Temp data cleaned (residue 0); batch shipment behavior unchanged (demo roster still all-true, no regression).
- Rebuild: `npm run build` (nest build + tsc) clean; dist restarted (session proc_b740a83d69e5, pid 15292, health 200).

### Remaining blockers / open decisions
- **G6 — `/school/students` server-side pagination:** documented, low priority, not a blocker.
- **G8 — standalone production-batch create/reconcile route:** covered by orders/reprint release; documented.
- **Orphaned `receipt.confirm` grant:** noted, not a gap (receipt uses `distribution.confirm`).
- **No production deploy** — owner-gated; local verification only.
