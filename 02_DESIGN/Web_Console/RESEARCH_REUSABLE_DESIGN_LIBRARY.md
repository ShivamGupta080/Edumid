# EdumID — Reusable Design Library, Project Design Instance & Compatibility Engine
## Gap analysis + decision record (owner-facing)

> Source document: `ChatGPT_Variable-Data-Printing-Details_20261129-1243.docx` (attached, 29 Nov 2026)
> — a 4-part ChatGPT conversation that specifies the EdumID "Reusable ID-card design + variable-data
> printing" module. **NOTE: AI-generated spec. It is INPUT, not an approved EdumID decision.**
> Cross-checked against `RESEARCH_VDP_SYSTEM.md`, `00_MASTER_KNOWLEDGE/` (PRS), and the live prototypes.
> Status: **research + decision record. Does NOT authorize backend/DB implementation by itself.**

---

## 1. What the spec mandates (the architectural rule)

The spec's single most important rule — everything else hangs off it:

> **Reusable Master Design → Project-Specific Design Instance → Locked Proof.**
> Super Admin / Vendor creates a reusable design ONCE. A school (Principal / Vice Principal) reuses it
> in a project, which creates a **project-specific snapshot instance**. The proof is generated from that
> instance and locked. Printing uses the locked proof. A master design update must **never** silently
> change an existing project's instance or locked proof.

Three independent layers (spec §2, §2.1):
| Layer | What | Who | Must stay |
|---|---|---|---|
| 1. Reusable Master Design | Template identity, owner (Platform/Vendor), design elements, variable field defs, card specs, published revisions | Super Admin + Vendor create | Reusable, versioned, immutable revisions |
| 2. Project Design Instance | Project-specific copy/snapshot of a selected master revision + its own revision + field mappings + applicability rules | Principal/Vice Principal configure | Independent of master edits |
| 3. Locked Project Proof | Approved project revision, assignment snapshot, data/photo refs, front/back renders | Production / Print | Immutable after lock |

Supporting engines the spec requires: **Form Settings compatibility engine** (grade a design
Fully / Partially / Incompatible against a project's Form Settings), **field mapping** (stable field-ID /
alias based, not name-based), **applicability rule builder + conflict engine** (no default design, one
design per student), **variable-data renderer**, **Auto Data Builder**, **proof lock**, **print batch**,
**tenant visibility + role-scoped access**.

---

## 2. What EdumID already HAS (verified against repo)

| Spec concept | Current EdumID artifact | Coverage |
|---|---|---|
| Inbuilt designer (canvas, QR, layers, bleed, safe-zone, variable binding) | `designer_app_prototype.html` (mobile), `Web_Console/staff_designer_console.html` (web), real engine: `C:\Users\shiva\vue-fabric-editor` `VdpPlugin.buildStudentId()` | ✅ strong |
| School-side select → assign → validate → proof → lock → change request → version history | `02_DESIGN/Mobile_Design/principal_app_prototype.html` — full 9-stage "Design & Proof Studio" (`PR_stuLockGate`: no default design, exactly-one-per-student, conflict + unassigned detection, Form Settings confirm) | ✅ strong |
| Form Settings + field mapping + conflict + proof-lock + revisions (proof workflow) | `principal_design_proof_studio.html`, `principal_proof_workflow_prototype.html` | ✅ good |
| Super Admin Master Design Templates (versions, current version, status, linked product, archive) | `Web_Console/super_admin_console.html` — `SA_designTemplates`, `SA_screenDesigns`, `SA_tplCard`, `SA_openTemplate/SaveTemplate/Preview` | ✅ good (Layer 1 partial) |
| Full VDP capability backbone (photo AI layer, CSV import, proof→order→production chain, print engine, public VDP profile, template versioning BR-073) | `02_DESIGN/Web_Console/RESEARCH_VDP_SYSTEM.md` | ✅ strong |
| Public 100-template VDP profile | `edumid_vdp_templates.html` + `edumid_student_vdp.html` | ✅ (digital side) |
| Vendor Design & Proof (template select, bind columns, bleed/DPI, group assign, sample proof) | `Web_Console/vendor_console.html` — `VN_screenDesign` | ✅ per-project |

**So Layer 1 (Super Admin master templates) and the school-side Layer 2/3 workflow mostly exist.**

---

## 3. What is genuinely MISSING (the build scope)

| # | Missing capability | Why it matters (spec) | Evidence of absence |
|---|---|---|---|
| M1 | **Vendor "My Design Library"** — vendor-owned reusable designs (owner_type, scope, publish/new-revision/archive), cross-project reuse | Vendor designs once, reuses across many schools/projects | `vendor_console.html` has only per-project `VN_templates`; no `owner`/library model. `grep "my design"` → none |
| M2 | **Project Design Instance (snapshot)** — "Use in project" creates a project-specific copy of a master revision, with its OWN revision + field mappings + applicability; master edits never touch it | The 3-layer decoupling the whole spec rests on | No `project_design_instance` concept anywhere; designs are per-project, not snapshots of a reusable master |
| M3 | **Form-Settings Compatibility Engine** — grade each published design revision Fully / Partially / Incompatible against a project's Form Settings; filter the library | Principal must only see designs that fit the project's data structure | `principal_app_prototype` has assignment-by-form-data + conflict, but no design-vs-form-settings grading; grep "compatib" → only weak hits |
| M4 | **Stable field registry / ID-based mapping** — template field ↔ project field by stable key + alias, not label | Field renames must not break mappings | Current mapping is label/name-based |
| M5 | **Auto Data Builder** — generate a suggested layout from project form settings / selected fields / uploaded artwork | Schools shouldn't hand-build every layout | `grep "auto.*layout|auto.*data.*builder"` → none |
| M6 | **Mobile "Product selection" as a distinct context** step (product → project → form settings) | Spec's mobile flow starts at product, not project | Principal flow starts at project selection |

Note: `spec_v20.txt` / `workflow_spec.txt` at repo root are a **different, older** ChatGPT conversation
(27 Nov, a Readdy.cc UI description) — not this spec. Do not confuse them.

---

## 4. Decisions required from the owner (do NOT decide silently)

| # | Decision | Why it's an owner call |
|---|---|---|
| D1 | **Android framework** — spec §30 says "Flutter is the approved mobile framework", but `RESEARCH_VDP_SYSTEM.md` G1/C5 records it as **TBD / pending approval**. Spec is AI-generated and is NOT approval. | Framework choice is an approved-decision gate (G1) |
| D2 | **DB schema for M2 (project_design_instances / revisions / field_mappings / assignment_rules)** — the spec proposes tables; PostgreSQL is approved (consistent). Confirm we add these as new tables vs. extend existing project/design tables. | Schema change = architecture + reversible-only-via-migration |
| D3 | **Reuse boundary** — confirm Master templates created by Super Admin are reusable by Vendors (spec) vs. vendor-only. Affects permission matrix §9. | Permission change |
| D4 | **Auto Data Builder** — confirm it's in scope for this phase (spec lists it as module 18) or deferred. | Scope |
| D5 | Treat this ChatGPT spec as **reference only**; all build work still needs the approved PRS/BR gates. | Governance (`.hermes.md`/AGENTS) |

---

## 5. Recommended build order (first increment)

Port the missing Layer into the existing surfaces (prototype → console), not a parallel app:

1. `reusable_design_library.html` (this repo) — design-reference prototype: My Design Library (vendor-owned)
   + Master Library (read-only) + **Use in project → Project Design Instance** + **Compatibility Engine**
   (Fully/Partially/Incompatible) + Auto Data Builder + stable-ID field mapping. → **built this session**.
2. Port into `vendor_console.html` (`VN_screenDesign` → add "My Design Library" + instance creation) and
   `staff_designer_console.html`.
3. Port compatibility-engine output into `principal_app_prototype.html` design-library stage (grade + filter).
4. Extend `super_admin_console.html` master templates with owner_type + publish/immutable revision semantics.
5. Backend (separate owner gate): `project_design_instances`, `project_design_revisions`, `project_field_mappings`,
   `design_assignment_rules/results`, `project_proof_revisions` — PostgreSQL + JSONB per spec §19.
