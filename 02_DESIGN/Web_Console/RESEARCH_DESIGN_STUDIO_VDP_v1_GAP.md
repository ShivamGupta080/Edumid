# EdumID Design Studio & VDP Specification v1.0 — Gap Analysis (Need / Have / Missing)

Source: `EdumID_Design_Studio_VDP_Specification_v1.0.docx` (29 Nov 2026, 4,290 lines, 29 chapters, 127,903 B).
Status of the spec itself: **"Planning specification. Decisions in chapter 28 must be confirmed before implementation."**
It consolidates + extends the earlier supplied design/printing brief (the ChatGPT VDP doc) and is the **formal companion** to UI Blueprint v2.1 and Public Portal Spec v1.0.
It also **corrects** Blueprint v2.1's rule builder (ch28.22): remove default design + first-match, adopt RDL-011 to RDL-013.

Legend: **Have** = implemented artifact exists · **Partial** = artifact exists but incomplete · **Missing** = none.

---

## 1. Spec anatomy (29 chapters)

| Ch | Domain | Core content |
|---|---|---|
| 1 | Architecture | RDL-001..018 rules + 5 proposals (RDL-019..022 + AI); **3-layer**: Master template → Project design instance → Locked proof; field registry; Form Settings snapshot |
| 2 | Roles/surfaces | SA, MV, SV, DS, PR, delegate, PM, OP, TC; W/T/M surfaces |
| 3–7 | Library | Template library, wizard (5 steps), inbuilt designer (Fabric), revisions/publish, sharing, import/export, edit-control lock |
| 8 | Data foundation | Field registry (standard identities, aliases, types, sensitivity) + Form Settings snapshot |
| 9 | Auto Data Builder | 5 modes (1 data-driven, 2 expression, 3 auto layout, 4 AI optional, 5 reuse) + Auto Layout Engine |
| 10 | Project design | Compatibility engine (Ready / Review / Blocked), project instance, field mapping (auto-map, aliases, confidence) |
| 11 | Principal mobile | Selection flow M-01 → M-13 (product → project → form settings → choose design → preview → mapping review → where apply → rule → assignment summary → variable preview → validation → save/submit → locked config + change request) |
| 12 | Update flow | Adopt template update vs keep current; locked → change request only |
| 13 | Assignment | Rule builder (no default design, overlaps are errors, every record exactly one — RDL-011..013), coverage 100% |
| 14 | Preview | Variable data preview, swipe, flag record |
| 15 | Validation | Validation engine + catalogue VAL-E/W + stress cases + Indic fit |
| 16 | Proof & change | Generate → submit → review → approve → lock; supersede; change request (raise/decide, re-approval) |
| 17 | Print engine | Print gate, jobs, sheets/PVC imposition, batches, QC, reprint, output security (checksum, expiry) |
| 18 | Notifications | Per-actor notify matrix |
| 19 | Data model | ~12 tables (reusable_designs, template_revisions, design_instances, field_mappings, assignment_rules, proof_revisions, print_jobs, batches, qc, reprint_requests, change_requests, field_registry, form_settings_snapshots, output_files) |
| 20 | API catalogue | Endpoint surface per role |
| 21 | Rendering/perf | **Deterministic render core** — preview = proof = print; perf targets |
| 22 | Non-functional | Security, audit, idempotency, retention |
| 23 | Drill-downs | DT-1..DT-31 |
| 24 | Actions | A-01..A-47 (who · guard · dialog · message · audit · notify) |
| 25 | Messages | MSG-01..MSG-58 |
| 26 | QA | Q1..Q26 functional, S1..S10 scope/security, rendering/perf, device/a11y, E2E E1..E7, DoD |
| 27 | Roadmap | DV1 Foundations → DV9 Hardening; first-release slice |
| 28 | Decisions | 22 open items to confirm |
| 29 | Glossary | Terms + doc control |

---

## 2. Coverage of current artifacts

| Spec area | Current artifact (verified) | Status |
|---|---|---|
| Library / wizard / designer / revisions / publish / share (ch3–7) | `reusable_design_library.html` (9 tabs, compat matrix, data-model tab, perms 8×12, preview modal, steppers, coverage bars, mapping override, proof lock, design-revision modal) | **Partial** — no import/export, no edit-control lock, publish change-summary not mandatory, share scope picker simplified |
| Field registry + Form Settings snapshot (ch8) | "Data Model" tab proposes 6 tables | **Partial** — not the full registry (aliases/types/sensitivity) |
| Auto Data Builder (ch9) | modes 1/2 hints in prototype | **Partial** — modes 3/5 + Auto Layout Engine + mode 4 (AI) absent |
| Compatibility engine + instance + mapping (ch10) | Ready/Review/Blocked grading; PDI-01 Configured / PDI-02 Proof Pending / PDI-03 Locked; mapping override + auto-map + snapshot rev | **Have** (closest to spec) |
| Principal mobile M-flow (ch11) | `principal_app_prototype.html`: form_settings (23), select_design (2) | **Partial** — M-03..M-11 steps missing: where-should-apply (0), assignment-summary (0), variable-data-preview (0), swipe (0), auto-data (0) |
| Assignment rules (ch13) | coverage bars + conflict counts | **Partial** — RDL-011..013 (no default / overlap error / exactly one) not explicitly expressed (default_design=0, exactly_one=0) |
| Preview / validation (ch14–15) | preview modal + flag concept | **Partial** — VAL-E/W catalogue not enumerated |
| Proof / change control (ch16) | proof gen → lock + revisions + freeze toast | **Partial** — change request (A-32/33, MSG-47/48) absent (change_request=0) |
| Print engine (ch17) | PM/operator consoles have print UI | **Missing on design side** — imposition=0, print_engine=0, checksum=0, render_core=0 across all design artifacts |
| **Render core / determinism (ch21)** | none | **Missing** — no shared render core; preview/proof/print are separate → Q26 (byte-identical) cannot pass |
| **Data model + API (ch19–20)** | backend modules: auth, audit, cards, clients, data, db, delivery, finance, health, orders, photos, school, settings, staff, student-identity, sync | **Missing** — no design/vdp/template/proof/print module; API catalogue unimplemented |
| Catalogues (ch23–25) | subset of messages/actions inside prototype | **Partial** — not a formal A-/MSG-/DT- catalogue |
| QA pack (ch26) | none | **Missing** |
| Roadmap DV1..DV9 (ch27) | prototype ≈ DV2/DV3 | **Partial** — DV1, DV5, DV7, DV8, DV9 not covered |

---

## 3. Genuinely MISSING (priority order)

1. **Shared render core (DV1, ch21)** — deterministic preview = proof = print. The single most important technical gap; E1, Q26, ch21 perf targets all depend on it. No artifact implements it.
2. **Backend design/VDP module + API (DV1, ch19–20)** — 12+ tables + endpoints (designs, revisions, instances, mappings, rules, proofs, jobs, batches, QC, reprints, change requests, field registry, form settings). **No NestJS module exists.**
3. **Print engine (DV8, ch17)** — print gate, jobs, imposition/sheets, batches, QC, reprint, checksum/expiry security. Design-side absent.
4. **Principal mobile full M-flow (DV6, ch11)** — M-01..M-13: missing where-should-apply, assignment summary, variable preview, validation, save/submit, change request.
5. **Change control (DV7, ch16)** — change request raise/decide + re-approval (A-32/33, MSG-47/48).
6. **Field registry + Form Settings snapshot (DV1, ch8)** — standard field identities with aliases, types, sensitivity; snapshots per revision.
7. **Auto Layout Engine + Auto Data Builder modes 3/5 (DV4, ch9)**.
8. **Validation catalogue (DV5, ch15)** — VAL-E01.., VAL-W01.., stress cases, Indic text-fit (Q13).
9. **QA pack (DV9, ch26)** — Q1..26, S1..10, perf, device/a11y, E2E E1..7, DoD.
10. **RDL-011..013 expression (ch28.22)** — prototype must state "no default design / overlaps are errors / every record exactly one design".

---

## 4. What we HAVE (reference — do not rebuild)

- `RESEARCH_VDP_SYSTEM.md` — approved backbone: data layer, photo layer (1:1 crop, AI queue), template/design layer (Fabric.js 6 shared designer), proof→order→production chain, print engine, commerce, public VDP profile.
- `reusable_design_library.html` — 3-layer prototype + compatibility engine + mapping override + proof lock.
- `RESEARCH_REUSABLE_DESIGN_LIBRARY.md` — 5 owner decisions (D1 Flutter TBD, D2 DB-schema gate, D3 reuse boundary, D4 auto-builder scope, D5 AI-spec = reference only).
- `principal_design_proof_studio.html`, `principal_proof_workflow_prototype.html`, `principal_quick_actions_prototype.html` — mobile proof/design studio.
- `designer_app_prototype.html`, `staff_designer_console.html` — designer surfaces.
- `edumid_student_vdp.html`, `edumid_vdp_templates.html` — VDP templates with QR.
- `production_manager_console.html`, `staff_operator_console.html`, `operator_app_prototype.html` — production/print UI.
- Backend: cards, orders, photos, school, staff, student-identity, sync, audit, clients, delivery, finance, settings, db + abac/guards.

---

## 5. Spec decisions (ch28) that change what we build — FLAG

| # | Topic | Working assumption | Impact |
|---|---|---|---|
| 1 | Vice Principal design selection | authorised school user gets permission from Principal | permission model |
| 2 | Principal surface | **mobile app is PRIMARY selection flow; web has full parity** | conflicts with Blueprint ch11 "Principal web-primary" — reconcile |
| 3 | Vendor template publish | vendor admin by default, configurable | A-04 guard |
| 4 | School mapping edits | Principal resolves Review items; deeper edits by vendor/DS | A-13..15 guard |
| 5 | AI layout | optional, off, no external data | mode 4 defer |
| 6/14/15 | Locked-project changes | via change request only; supplementary proof for limited records | A-31..33 |
| 7/21 | Fonts/Indic + licences | platform font set w/ embedding licences; vendor upload needs licence | ch8, Q1 |
| 8 | Photo resolution | target + hard minimum configurable per project/template | VAL-E04 |
| 9/10 | QR + sensitive fields | token/URL; verification page shows only school-approved; blood group never in QR by default | ch17 QR |
| 11 | Batch/QC | batch 250 cards; QC sample 5% or 20 | ch17 |
| 12 | File retention | purge after order close + retention; locked proof kept | ch22 |
| 13 | Printer/output | sheet PDF + per-card images; named profiles later | ch17 |
| 16 | Vendor-to-vendor sharing | not allowed except via Super Admin platform share | A-07 |
| 17 | Teacher/staff/driver designs | same engine; separate field sets | ch8 registry |
| 18 | Reprint cost | approver decides; per commercial policy | A-45 |
| 19 | Back-side ownership | defined in template; project may edit static text before lock | ch5 |
| 20 | Expiry date | derived from session end by template rule | ch8 |
| 22 | Blueprint correction | remove default design + first-match; adopt RDL-011..013 | ch13, already noted |

---

## 6. Recommended build order (spec DV1..DV9 vs what exists)

The existing prototype effectively covers **DV2/DV3** (library + project instance + compatibility + mapping). The spec's **minimum usable slice (ch27.1)** adds: field registry + Form Settings snapshot + compatibility (DV1), basic designer + publish/revisions (DV2), project instance + auto-map (DV3), auto build 1/2 (DV4), rules + coverage (DV5), preview/validation/proof/lock (DV5+7), single+PDF output with batches + PM start (DV8), Principal mobile selection (DV6).

**The honest next step is DV1 foundations** — field registry, Form Settings snapshot, and the **shared deterministic render core** — because render determinism (ch21), validation (ch15), proof (ch16) and print (ch17) all hang off it. We have strong UI prototypes but no deterministic render engine and no backend module.

---

## 7. Conflicts / cautions

- **Spec supersedes the earlier ChatGPT VDP brief.** `reusable_design_library.html` + `RESEARCH_REUSABLE_DESIGN_LIBRARY.md` were built from that brief; the spec formalizes + corrects it. The prototype should be upgraded to trace spec IDs (RDL-xxx, A-xx, MSG-xx, VAL-xx) so it is auditable against the spec.
- **RDL-011..013 not yet expressed** in the prototype ("exactly one design per record" / "no default design" absent; overlap present).
- **Surface emphasis conflict:** spec ch28.2 = mobile primary for Principal; Blueprint ch11 = Principal web-primary with mobile web. Needs a Product call before building DV6.
- **Spec ch28.22 correction** (remove default design / first-match) matches the Blueprint v2.1 rule-builder correction already recorded — consistent.
- Backend currently has **no design module** — DV1/DV3/DV7/DV8 backend work is net-new, not an extension.

---

*Generated 29 Nov 2026 from a full read of the Design Studio VDP Specification v1.0 (4,290 lines / 29 chapters) and a live survey of `02_DESIGN/Mobile_Design`, `02_DESIGN/Web_Console`, and `03_SOURCE_CODE/backend`. Statuses marked via direct grep/count on artifacts; "Have" only where confirmed. This is a gap analysis for the owner — no implementation authorized by this document alone.*
