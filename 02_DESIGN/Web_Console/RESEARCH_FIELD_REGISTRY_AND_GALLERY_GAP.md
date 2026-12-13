# EdumID Template Gallery + Zero-Mapping Architecture — Gap Analysis (Need / Have / Missing)

Source: `ChatGPT_Template-Gallery-UI-Design_20261129-1800.docx` (ChatGPT conversation: 2 May 2026 gallery-UI + 29 Nov 2026 detailed Variable Naming / Data Schema / Zero-Mapping spec; 2,537 lines).
Status: **AI-generated — INPUT only, NOT an approved EdumID decision.** Same governance as the other two specs.

---

## 1. What this spec is

Two halves:
- **Template Gallery UI (May)** — gallery entry point, responsive grid, filters (size / category / orientation), card structure (preview, name, metadata, Use / Preview / Edit / star), Recommended + Recently Used rows, "Use with Sample Data" toggle, favourites.
- **Zero-Mapping Architecture (Nov)** — the core of this doc: **one Global Field Registry** feeding Designer Studio + School Form Settings + CSV Import + Template Rules + PDF generation, so no manual mapping is ever needed.

The critical rules (final answer, Part 7.2 / Part 15) **match the Design Studio VDP Spec v1.0 (same day)**:
- **No priority-based assignment** (supersedes the earlier May rule engine's priority + default).
- **No implicit default design.**
- **Exactly one design assignment per record** (UNIQUE constraint).
- **Conflicts detected and resolved before locking.**
- **Lanyard / other product components = separate component assignments**, not extra full-card designs.
- **Locked proof immutable**; post-lock changes via change request only.
- **PostgreSQL** (relational core + JSONB) — the doc itself rejects the earlier MongoDB-based VDP discussion.
- **Background rendering workers + job queue** for bulk generation.

---

## 2. Coverage of current artifacts

| Spec element | Current artifact (verified) | Status |
|---|---|---|
| **Global Field Registry** (field IDs, aliases, types, labels en/hi, sensitivity, permissions, available_in) | **None** — no artifact anywhere in `02_DESIGN` | **Missing** (doc's #1 recommendation) |
| Field ID / snake_case naming standard | field names in `reusable_design_library.html` (12 snake_case hits) but **no central registry / standard** | **Missing** |
| Form Settings integration | `principal_app_prototype.html` form_settings (23 refs) + prototype "Data Model" tab | **Partial** |
| Designer variable integration (store **field_ref**, enforce type, variable picker) | Fabric-based VDP plugin (`VdpPlugin.buildStudentId`, bound fields FullName/Class/Section/RollNo/BloodGroup/ValidTill/StudentID) + `designer_app_prototype.html` | **Partial** — stores display labels, not immutable field_ref; no type enforcement |
| CSV/Excel normalization engine (aliases, unique resolution, conflict detection) | import UI in staff/principal consoles | **Partial** |
| Template compatibility checker (Ready/Review/Blocked + "variables used / available") | `reusable_design_library.html` compat matrix | **Partial** — grades present; card-level "8/8 variables" metadata **not** present |
| Multi-template Rule Builder (no priority, no default, exactly-one, conflicts) | coverage bars + overlap counts (overlap=3) | **Partial** — RDL-011..013 not explicit |
| Student-wise design assignment (one per record) | rule preview "648 of 1,200" | **Partial** |
| Proof snapshot + lock (immutable) | proof lock + revisions + freeze toast | **Have/Partial** |
| PDF rendering + imposition (3 output modes, sheet settings, DPI/bleed/duplex/cut marks) | **none on design side** (imposition=0, print_engine=0, render_core=0) | **Missing** |
| Template Gallery UI (size/category/orientation filters, recommended, recently-used, favourites, use-with-sample-data, card metadata) | category (16) + orientation (1) in `reusable_design_library.html`; category (5) + recently (1) + use-with (2) in `staff_designer_console.html` | **Partial** — **no size filter, no recommended row, no favourites, no use-with-sample-data toggle** anywhere |
| Background rendering workers + job queue | backend has **no design/VDP module** | **Missing** |
| PostgreSQL + JSONB entities (~19 tables) | prototype "Data Model" tab proposes 6 tables | **Missing** as schema |
| Perf targets (≈50k records/day; 10k-record PDF <8 s as benchmark) | no tests/benchmarks | **Missing** |

---

## 3. Genuinely MISSING (priority, per the doc's Part 14 roadmap)

1. **Global Field Registry Master Specification** — the doc's explicit "next development artifact"; the single developer reference. **Does not exist.**
2. **Field ID naming standard + immutable field_ref in the designer** — designer must store `field_ref`, not `{{label}}`; variable picker + type enforcement.
3. **CSV normalization engine** — canonical + alias resolution, unique-match rule, conflict detection, per-category validation (registered / not-enabled / not-mapped / missing-value / wrong-type).
4. **Template compatibility checker with card-level metadata** — "Variables used N / Available N", per-school form settings.
5. **Multi-template Rule Builder** — no priority/default, exactly-one per record, conflicts before lock, explicit "remaining records" assignment, **lanyard/component as separate assignment**.
6. **PDF rendering + imposition engine** — 3 output modes (per-template / combined / component-wise), sheet settings, DPI, font embed, bleed+safe area, duplex alignment, cut marks, colour profile.
7. **Template Gallery UI upgrades** — size filter, recommended row, recently-used, favourites/star, "Use with Sample Data", compatibility badge.
8. **Background rendering workers + job queue** — idempotent, resumable, per-record failure tracking.
9. **PostgreSQL + JSONB schema** (~19 tables; `UNIQUE(project_id, student_record_id)`; immutable proof; tenant isolation; audit).
10. **Acceptance test pack** (Part 14.1 — 15 tests) + perf benchmarks.

---

## 4. What we HAVE (reference)

- `reusable_design_library.html` — 3-layer prototype, compatibility grades, mapping override, proof lock, assignment coverage.
- `RESEARCH_VDP_SYSTEM.md` — approved backbone (data, photo 1:1 crop, Fabric.js 6 designer, proof→order→production, print engine).
- `RESEARCH_DESIGN_STUDIO_VDP_v1_GAP.md` — prior gap analysis (Design Studio spec) — same domain, same gaps (field registry DV1, render core, backend module).
- `RESEARCH_REUSABLE_DESIGN_LIBRARY.md` — 5 owner decisions (D1 Flutter TBD, D2 DB gate, D3 reuse boundary, D4 auto-builder scope, D5 AI-spec = reference).
- `principal_app_prototype.html` (form settings), `designer_app_prototype.html` + `staff_designer_console.html` (designer), `edumid_vdp_templates.html` (QR templates), PM/operator consoles (print UI).

---

## 5. Conflicts / flags

- **Flutter claim:** this doc says "Flutter is approved for mobile" — but the approved `RESEARCH_VDP_SYSTEM.md` (G1/C5) records Flutter as **TBD / pending approval**. An AI-generated assertion is NOT approval. **Flag** (matches decision D1 from the earlier research doc — do not treat this as the Flutter gate).
- **MongoDB references** (early May: change streams, collections, schema) — the doc itself later states MongoDB-based VDP discussion must NOT override the approved PostgreSQL decision. Self-corrected; PostgreSQL stands.
- **"10,000 records < 8 seconds"** — the doc explicitly says treat as a benchmark to validate against real complexity, not a guaranteed result. Accept as benchmark only.
- **No priority / no default / exactly-one** — CONFIRMED by both this doc (Part 7.2/15) and Design Studio VDP Spec ch28.22. **Do NOT reintroduce the May rule engine's priority+default** — that is explicitly superseded.
- **Lanyard/component assignment** is separate from card design assignment — good scalability point; keep separate in the rule builder.

---

## 6. Recommended next artifact

The doc's own recommendation (Part 16): **"the complete EdumID Global Field Registry Master Specification: an exhaustive field catalogue with permanent IDs, aliases, types, categories, permissions, validation, custom-field rules and Designer compatibility."** This is:
- the **#1 critical** item in its roadmap,
- the same gap as Design Studio VDP **DV1** (field registry + Form Settings snapshot),
- a **document** (not UI/code), so low-risk to produce,
- the **prerequisite** for everything downstream (designer `field_ref`, CSV normalization, compatibility, rules, PDF).

Producing it is **owner-gated** (D1 Flutter, D2 DB schema) and it must NOT be treated as authorization to change the DB/backend — it is the single developer reference, to be validated against the master PRS before implementation.

---

*Generated 29 Nov 2026 from a full read of the ChatGPT Template Gallery + Zero-Mapping doc (2,537 lines) and a live survey of `02_DESIGN/Mobile_Design` + `02_DESIGN/Web_Console` + backend modules. Statuses verified by grep/count. This is a gap analysis for the owner — no implementation authorized by this document alone.*
