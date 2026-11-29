# Research Report — Production Manager role in Variable Data Printing (VDP)

**Module:** EdumID / mID Card — Design Studio & Variable Data Printing (VDP Specification v1.0, 29 Nov 2026)
**Role under research:** Production Manager (PM)
**Date:** 29 November 2026
**Sources:** VDP Spec v1.0 (ch2.4, ch3, ch17, ch23.4, ch24.5, ch26, ch28) · existing PM console prototype (`02_DESIGN/Web_Console/production_manager_console.html`, 5348 lines) · industry VDP production-management research (datacalculus.com, yourabt.com, fujifilm print-us)

---

## 1. Role definition (spec ch3.3 + ch2.4)

The Production Manager owns everything from a confirmed order to dispatch — **never the design**. Responsibilities:

| Can do | Cannot do |
|---|---|
| Validate production readiness (print gate) | Edit or change designs |
| Generate and release print jobs | Change vendor-set production priority |
| Start printing (PM only — approved rule) | Approve proofs |
| Assign operators and machines | Change order / billing data |
| Record QC pass/fail, damage, defects | See finance, margin or billing (C73) |
| Create reprint requests; dispatch | See other vendors' scope (BR-009) |

**Surfaces (ch2.4):** Tablet (primary) and Web. Large touch targets; **hold-to-confirm** for critical actions (start printing, release, complete). Machine Operator works on a minimal task screen under PM assignment.

**Approved rule (carried from v1.0):** *Only the Production Manager starts printing. The Machine Operator works under PM task assignment. Vendor-set production priority is preserved.*
**Scope rule (BR-009 / C73):** PM sees only assigned vendors; no finance/margin/billing; vendor priority is read-only for the PM.

## 2. Permission matrix (spec ch3.1) — PM column

| Capability | PM |
|---|---|
| Project design instance / field mapping | — |
| Assignment rules | V, E, A |
| Preview (actual data in project scope) | V |
| Validation run and review | V |
| Proof generate / approve | — |
| Change request after lock (raise / decide) | C / — |
| Print job generate / release | C, A |
| Print batch execute (start print) | A |
| Operator tasks (assigned) | E |
| QC, damage record, reprint request | C, E (defect report C*) |
| Design audit | V* |

## 3. End-to-end workflow (spec ch17 + ch23.4 traces)

```
Order Confirmed (quantity locked)
   │
   ▼
[DT-25] Print job generator (W-13)
   A-34 Create job (order Confirmed + proof Locked, else MSG-32)
   A-35 Validate print gate  → gate results (VAL-E11/E08/E12/E07/E14, order qty MSG-31)
   A-36 Generate files (background job; checksum verified → MSG-42 if not)
   A-37 Release to Production Manager (MSG-34) → PRINT_JOB_RELEASED
   │
   ▼
[DT-26] Batch list (vendor priority then SLA)
   A-38 Assign operator + machine (dialog: operator, machine, target) → BATCH_ASSIGNED
   │
   ▼
[DT-27] Batch detail › precondition panel
   A-39 Start printing (PM ONLY, hold-to-confirm) → PRINT_STARTED (MSG-36)
   │         └─ Operator: Begin task locked until PM starts (Ch30)
   ▼
[DT-28] Operator My Tasks › task
   A-41 Record quantity / damaged (reason + photo) / issue → TASK_PROGRESS / CARD_DAMAGED
   A-42 Complete task (checklist ticked + quantities reconciled; MSG-37 on variance)
   │
   ▼
[DT-29] Batch › QC tab
   A-43 Record QC (checklist, result, defects, photos) → QC_PASSED / QC_FAILED (MSG-38)
   │         └─ Fail → prompt to create reprint (linked Reprint Sub-Batch, BR-077)
   ▼
[DT-30] Reprint request (vendor notification)
   A-44 Create reprint request (F9: cards, reason, evidence) → REPRINT_REQUESTED
   A-45 Vendor/Admin decide (cost responsibility; reason on reject) → REPRINT_APPROVED (MSG-40)
   │         └─ Approved → linked job from the SAME locked proof, vendor-set priority
   ▼
[DT-31] Change request (if data/design cause)
   A-32/33 Raise + decide → new proof version; reprint then uses new proof
   ▼
Dispatch — Ready for Dispatch only QC-approved, packed quantities (C46); partial dispatch tracked (BR-079)
```

## 4. Print gate — preconditions the PM must satisfy (spec ch17.1 / ch15.3)

| Check | Code | Blocks |
|---|---|---|
| Proof locked and current | VAL-E11 | Job create |
| Order Confirmed | Order status | Job create |
| Assignment valid (exactly one design per record) | VAL-E03, VAL-E06 | Generate |
| Required data + photos present | VAL-E01, VAL-E02, VAL-E04 | Generate |
| Mapping valid; design revision valid | VAL-E05, VAL-E12 | Generate |
| QR data valid; tokens unique | VAL-E07, VAL-E08 | Generate |
| Fonts and assets embeddable | VAL-E09, VAL-E14 | Generate |
| Print configuration valid | Configuration | Generate |
| Job ≤ remaining order quantity | MSG-31 | Generate |
| Output checksum verified | MSG-42 | Release |

**No override** for any print gate error (spec ch15.3).

## 5. PM screens in the existing console (18) — coverage

| Console screen | Spec chapter | Covers |
|---|---|---|
| Shop-floor dashboard | ch2.4 | Assigned vendors only, no finance/margin/billing (C73), tablet-first |
| Production Queue | ch17.1 | Confirmed + released orders, vendor priority then SLA (BR-072) |
| Active Jobs | ch17.6 | Per-job state machine, skipped stages, rework/reprint/scrap/hold |
| Quality Control | ch17.9 | Pass/fail per stage (C31), linked reprint sub-batch (BR-077) |
| Stages & Operators | ch17.6/17.7 | Assign operators (C45), actor/start/end/remarks (BR-078) |
| Dispatch | ch17 (dispatch) | QC-approved packed only (C46), partial dispatch (BR-079) |
| Holds & Exceptions | ch17.9 | Hold with reason, release when blocker resolved (audited) |
| Machines | ch17.6 | Tablet status board, load |
| Schedule & Plan | ch17.7 | Day/week grid; planning within vendor priority (Ch15.4) |
| Task Management | ch17.7 | Create tasks (machine, target, instruction), assign operators (Ch15.2) |
| Print Execution | ch17.7 | Setup checklist, counters, waste/defect, QC, completion (Ch15.2) |
| Reprints | ch17.9 | F9 request, vendor/admin approve, linked job (Ch15.5) |
| Materials & Stock | ch17.6 | Stock, reserved, reorder (BR-082) |
| Operator View | ch17.8 | Assigned batches only; Begin locked until PM starts (Ch30) |
| Reports | — | Throughput, SLA, defects/reprints, dispatch |
| Support Tickets | ch21 | Raise linked ticket (F14) |
| Locked Approvals | ch16 | Above-PM decisions shown as explicit gate |
| Student Cards | — | Per-card journey, scoped C73 (admission/name/class only) |

## 6. Gap analysis — console vs VDP spec

| Gap | Severity | Evidence | Status |
|---|---|---|---|
| No VDP spec code citation (VAL/MSG/DT/A) | **High** | `VAL-E11:0`, `MSG-3x:0`, `DT-2x:0`, `A-3x/4x:0` in console | **FIXED** (commit `891d476`) — gate/QC/reprint/dispatch/execution/drill now cite VAL-E11, MSG-31/32/37/38/40/42, DT-25..31, A-34..47 |
| Sheet imposition not detailed | Med | `imposition:0`, `sheet:5` | **FIXED** (`891d476`) — Sheet Imposition card added (ch17.3: A4 10-up, bleed 3mm, marks, gutter 2mm, slug) |
| No explicit "Generate files" step | Med | `Generate:0` | **FIXED** (`891d476`) — setup checklist precondition cites A-36 generate + MSG-42 checksum; gate trace shows A-36 |
| No hold-to-confirm on critical actions | Med | `hold-to-confirm:0` | **COVERED** (`891d476`) — start/release use typed-RELEASE confirm modal (stronger than hold-to-confirm) |
| No checksum / integrity reference | Med | `checksum:0` | **FIXED** (`891d476`) — MSG-42 cited on gate + setup checklist |
| Batch size / QC sampling (open decision) | Low | — | ch28 #11: batch 250 cards, QC sample 5% or 20 — confirm before impl |
| Print file retention (open decision) | Low | — | ch28 #12: purge after order close + retention period; locked proof retained |
| Reprint cost responsibility (open decision) | Low | — | ch28 #18: approver decides; per commercial policy |

## 7. Industry best practices for a VDP PM (web research)

1. **Quality control & consistency** — in-line QC, regular audits of colour consistency, resolution, alignment; real-time monitoring; corrective action before escalation (datacalculus).
2. **Automate repetitive tasks** — calibration, data entry, inspections; reduces human error, raises speed (datacalculus, yourabt).
3. **Data infrastructure + data dictionary** — VDP is per-piece unique, so a **static proof cannot benchmark quality**; each card must be validated against its own data (fujifilm). Verify data accuracy, compare print vs source, flag errors.
4. **Standardize** — preset RIP queues by media/quality, standardized imposition templates, preflight automation, repeatable colour targets + calibration schedules, default finishing paths (yourabt).
5. **Proofing workflow with sign-off checkpoints** — clear job tickets, colour tolerances set in writing, shared proofing rules (yourabt).
6. **Categorize reprint reasons** — fix root causes, not just reprints (yourabt). (Spec ch17.9 damage reasons: printer jam, misprint, damage, data issue — matches.)
7. **KPIs** — production speed, defect rate, resource utilisation; predictive analytics on historical trends (datacalculus).
8. **Collaboration** — coordinate design / pre-press / post-production; integrated communication (datacalculus, yourabt).

## 8. Open decisions (spec ch28) that affect PM

| # | Topic | Working assumption |
|---|---|---|
| 11 | Batch size & QC sampling | Batch 250 cards; QC sample 5% or 20 cards |
| 12 | Print file retention | Purge after order close + retention period; locked proof retained |
| 13 | Printer/output support | Sheet PDF + per-card images at launch; named printer profiles per vendor |
| 18 | Reprint cost responsibility | Approver decides; per commercial policy |
| 6 | Supplementary proof after lock | Limited set via change request; full re-approval for design changes |

## 9. Conclusion

The PM console prototype already implements the **full PM workflow** (order → job → gate → batch → start → QC → reprint → dispatch) with correct scope guards (assigned vendors only, no finance/billing, vendor priority preserved, PM-only start, operator-begin-locked-until-PM). Its **main gap is spec traceability**: it cites blueprint rules (BR-*, Ch15, C73) but not the VDP spec's validation codes, messages, drill-down traces or action IDs. Aligning it the way `reusable_design_library.html` was aligned (spec ch15/23/24 codes inline) is the single highest-value next step, plus adding sheet imposition, the explicit generate-files step, hold-to-confirm and checksum integrity.
