# VDP Spec v2.0 — Delta Audit & Prototype Gap Report

**Spec:** EdumID Design Studio & VDP Specification **v2.0** (30 Nov 2026, 8155 lines / 264K chars)
**Compared to:** v1.0 (29 Nov 2026)
**Prototypes audited:** `reusable_design_library.html` (Design Studio), `production_manager_console.html` (Production Manager)

---

## 1. What v2.0 changes vs v1.0

| Area | v1.0 | v2.0 | Impact on prototype |
|---|---|---|---|
| Chapters 1-27 (all content) | — | **UNCHANGED** (spec 29.1) | v1.0 alignment **still valid** — no rework |
| Chapter 28 (open decisions) | rows 1-22 | **+rows 23-31** | New decisions to note |
| Chapter 29 (glossary) | glossary | glossary → **ch37** | — |
| **NEW ch29-36** | — | drill-down framework, 31 screen cards, step traces, state machines, dashboard drill, dialogs, decision tables, traceability | **not yet implemented** |
| Validation codes | 24 (E01-14/W01-10) | 24 (E01-14/W01-10) | **UNCHANGED** ✓ |
| Action catalogue (A-) | A-01..A-47 | A-01..A-47 | confirmed; design library cites A-01..33, PM console cites A-34..47 |
| Messages (MSG-) | MSG-01..48 | **MSG-01..70** (+49-70) | prototype cites ≤48; 12 new (MSG-59-70) not cited |
| Drill traces (DT-) | DT-1..31 | DT-1..31 + **step-level DT-n.s** (ch31) | 10 flows have step traces now |
| Design rules (RDL-) | 18 | **RDL-001..022** (ch36.1) | prototype cites only RDL-011/012/013 |

## 2. Screen ID register (ch30.1) — official IDs

| ID | Screen | Prototype screen(s) |
|---|---|---|
| W-01 | Design dashboard | Projects / Dashboard |
| W-02 | Library screen | Master Library / Template Gallery |
| W-03 | Template preview | Template preview |
| W-04 | Create design wizard (1-5) | My Designs (wizard) |
| W-05 | Designer workspace | Render Core (designer) |
| W-06 | Project design instances (list+detail) | Instances |
| W-07 | Template update compare | — |
| W-08 | Validation results | Validation |
| W-09 | Proof generation and review | Proof / Print |
| W-10 | Change request | Change Control |
| W-11 | Field mapping screen | Field Registry / Mapping |
| W-12 | Assignment screen | Rule Builder |
| W-13 | Print job generator | Print Engine |
| W-14 | Batch management (PM) | Print Engine (batches) |
| W-15 | Operator task screen | (PM Operator View) |
| W-16 | Reprint request | (PM Reprints) |
| W-17 | Auto Data Builder | Auto Data Builder / Auto Layout |
| W-18 | Variable data preview | Variable preview |
| M-01..13 | Principal mobile design selection | (mobile prototypes) |

## 3. What the prototype already satisfies (ch1-27 unchanged, no rework)

- 24-rule validation catalogue (VAL-E01..E14, W01..W10) — exact ✓
- Compatibility states Ready / Review / Blocked (ch10.2) ✓
- Drill-down trace citations DT-1..31 (ch23) ✓
- Action citations A-* (ch24) ✓
- Message citations MSG-30/31/42 etc. ✓
- Screen flows map to the official W-IDs above ✓

## 4. v2.0 drill-down layer — gaps in the prototype

| Identifier | Spec | Prototype (design library / PM console) |
|---|---|---|
| W-xx screen IDs | ch30.1 (W-01..18, M-01..13) | **0** — no screen-ID tagging |
| L0-L8 drill levels | ch29.2 (workspace→side effects) | **0** — drawer is L3/L4 only, no level labels |
| ST-n state machines | ch32 (11 objects) | **0** |
| DL-nn dialogs | ch34 (20 dialogs) | **0** |
| ER-nn recovery | ch35.5 (recovery catalogue) | **0** |
| DT-n.s step traces | ch31 (10 flows) | **0** — cites only DT-n (ch23) |
| MSG-49..70 | ch25 + ch34.5 (12 new) | **0** |
| A-41..47 production actions | ch24 | 0 in design library (PM console has them) |
| Decision tables (compat / auto-mapping / assignment / validation gate) | ch35.1-35.4 | **0** |
| RDL-001..022 | ch36.1 | only RDL-011/012/013 cited |
| Test cases Q27..53, S11..16, E8..11 | ch36.3-36.4 | **0** |

**Conclusion:** the prototype is fully v1.0-aligned (ch1-27 unchanged, so nothing stale), but it has **none of the v2.0 drill-down layer** (ch29-36). This is an **annotation/extension pass**, not a rebuild — the screens themselves are unchanged per ch29.1; they need to be tagged with the official v2.0 identifiers (W-IDs, L-levels, ST-n, DL-nn, DT-n.s, ER-nn, decision tables, RDL-001..022, new messages, test-case references).

## 5. Alignment work proposed (ch29-36)

1. **Screen-ID tagging** — each prototype screen card/sidebar route carries its W-ID (W-01..W-18) as a chip in the page head (e.g. "W-06 · Project design instances").
2. **Drill levels** — each drill-down drawer annotated with its L-level chain (L2 tile → L3 record → L4 tab → L5 control → L6 dialog → L7 outcome → L8 side effects).
3. **Step-level traces** — the 10 key flows (DT-1, 9, 12, 13, 14, 16, 18, 24, 25, 29) get DT-n.s step traces in the TRACE callouts.
4. **State machines** — ST-n chips on status steppers (proof versions, batch, job, reprint, change request).
5. **Dialogs** — modals tagged DL-nn; new MSG-59..70 cited where they fire.
6. **Decision tables** — compat (Ready/Review/Blocked), auto-mapping, assignment, validation-gate matrix as a reference panel.
7. **Recovery** — ER-nn error-recovery rows on validation/error states.
8. **Traceability** — RDL-001..022 + Q27..53 coverage note.

This is ~a focused annotation pass on `reusable_design_library.html` (and, for production W-13..16, the PM console).
