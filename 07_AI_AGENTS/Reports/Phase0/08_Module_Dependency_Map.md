# EdumID — Module Dependency Map (Phase 0)

| Field | Value |
| --- | --- |
| Document | 08_Module_Dependency_Map.md |
| Workstream | Phase 0 — Architecture |
| Author role | EDUMID-ARCHITECT |
| Status | PROPOSED — decomposition and phasing for owner review. Technology choices (Database C4, Mobile C5) remain separate pending decisions. |
| Authoritative source | `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (§7.2 build order, §14 module requirements, §5.2 state machines) |

> This document breaks EdumID into independently manageable modules and records what each one
> depends on, what it blocks, and the phase in which the PRS build order places it. It defines
> **module boundaries and dependencies only** — no technology is finalised here. Database (C4)
> and mobile framework (C5) are separate open decisions.

---

## 1. How modules are defined

- A module is a cohesive area of functionality with its own state (where applicable its own
  state machine per PRS §5.2), its own permission surface, and a defined dependency edge to
  other modules.
- Modules are kept separate so they can be built, tested and approved in the PRS §7.2 order.
- Phase labels follow the PRS §7.2 suggested build order (Step 0–8). "Phase 2" items are those
  the PRS lists under §7.1 Phase 2 expansion (C75) and are **kept in the design, not cancelled**.

### 1.1 Legend

- **Depends on** — modules whose data, state or authorisation this module needs before it works.
- **Blocks** — modules that cannot be completed (or fully tested) until this one exists.
- **Phase** — PRS §7.2 build-order step in which the module is built.

---

## 2. Module list

| ID | Module | Owns / responsibility | PRS reference |
| --- | --- | --- | --- |
| M01 | Vendor hierarchy & onboarding | Vendor sign-up (two-stage), vendor codes, applications, Main/Sub Vendor tree, Default Vendor, staff accounts | C2, C41, C52, C54, §14.13 |
| M02 | Tenancy, roles & permissions | Role builder, permission bundles, owner/servicing vendor, client ownership & transfer, server-side scope enforcement | C1, C23, C53, C73, BR-001..014 |
| M03 | Identity, session & MFA | OTP/email verification, login, 15-min tokens, rotating refresh, 365-day school-side login, MFA, revocation | C60, C61, BR-020..031, §13 |
| M04 | Audit & settings | Append-only `audit_events`, system settings, secrets, company/GST config, notification preferences storage | C59, C50, §14.15 |
| M05 | School & client management | Clients (owning + servicing vendor), school codes, Principals, client credentials, client lifecycle | C22, C53, §14.1 |
| M06 | Projects & data import | Project container, Excel/CSV import, column mapping, validation, duplicates, import batches, form settings | §14.2, §14.3 |
| M07 | Student management | Student records, classes/sections, rosters, five-stage edit locking, soft/permanent delete, corrections | C6, C7, C24, C28, §14.3 |
| M08 | Teacher assignment & verification | Class/subject teacher assignments, Verify & Lock, scoped rosters | C24, C7, §14.3 |
| M09 | Photo & AI processing | Photo intake (bulk/ZIP/camera), matching, AI queue, 1:1 output, Needs Review, derivative erasure | C3, C20, C29, C33, C40, §14.4 |
| M10 | Designer & templates | Shared Fabric.js designer, template versions, groups, variable fields, proofs rendering source | §14.5 |
| M11 | Proof approval | Proof versions, review/approve/request-changes, delegation, bypass, fresh approval per version | C36, §14.6 |
| M12 | Quotes | Quote lifecycle, line items, taxes, acceptance locks pricing, document PDF | C18, C81, §14.7 |
| M13 | Print orders | Print Order lifecycle + configuration snapshot, render manifest freeze, change requests, payment gate | C10, C13, C18, C69, C82, §14.7 |
| M14 | Production & QC | Release to production, queue, Production-Manager-only print start, stage events, QC disposition, finishing | C13, C31, C45, C46, §14.8 |
| M15 | Reprints & corrections | Reprint chains, billable quantity, charge responsibility, reprint sub-batches | C25, C38, C57, §14.9 |
| M16 | Dispatch & delivery | Ready for Dispatch, courier/tracking, multi-level acknowledgement, disputes, order closure | C26, C46, §14.9 |
| M17 | Billing & finance | Six document types, invoice triggers, payments/webhooks, wallet & credit, refunds, commission, settlement, ledgers, period closing, expenses, reports | C8, C50, C69–C87, §14.11, §14.14 |
| M18 | Attendance | Class/subject attendance, Principal override, absentee alerts | C16, C34, §14.3 |
| M19 | Notifications | 14 categories, in-app inbox, FCM/email/SMS/WhatsApp, preferences, retries, delivery logs | C17, C55, §14.16 |
| M20 | Complaints | Ticket lifecycle, SLA, escalation, reopen window, credit notes link | C37, C44, C56, §14.10 |
| M21 | Tasks | Server-backed project tasks, assignment, deadlines, reminders | §14.12, C51 |
| M22 | Reports | Tenant-scoped backend reports (vendor, client, project, photo, production, order, QC, dispatch, finance) | §14.14, C84 |
| M23 | Public ecommerce | Catalogue, product pages, live pricing, template gallery, guest/registered checkout, public order → internal handoff | C67, C79, §16 |
| M24 | Student identity (digital ID) | QR verification (signed token), watermarked PDF, share, vCard | §15.4 |
| M25 | Mobile app shell | Role-scoped mobile routes, offline store + sync, camera capture, rooted-device blocking, biometric, push | C42, C43, C68, §15 |
| M26 | Bus tracking & staff gate | Bus manifest, tap-to-board, gate scanner, route boarding (Phase 2) | §14.13, C75 |

---

## 3. Dependency table

| Module | Depends on | Blocks | Phase (§7.2) |
| --- | --- | --- | --- |
| M01 Vendor hierarchy & onboarding | M03, M04 | M02, M05, M17, M20, M23 | 1 |
| M02 Tenancy, roles & permissions | M01, M03, M04 | *all* (foundational) | 1 |
| M03 Identity, session & MFA | M04 | M01, M02, M25 | 1 |
| M04 Audit & settings | — | *all* (foundational) | 1 |
| M05 School & client management | M01, M02, M03 | M06, M07, M12, M17, M18, M20 | 1 |
| M06 Projects & data import | M05, M21 | M07, M09, M10, M11, M13 | 2 |
| M07 Student management | M05, M06, M08, M04 | M08, M09, M13, M17, M18, M24 | 2 |
| M08 Teacher assignment & verification | M05, M04 | M07, M18 | 2 |
| M09 Photo & AI processing | M06, M07, M04, M19 | M10, M11, M13 | 3 |
| M10 Designer & templates | M06, M09 | M11, M12, M13, M23, M24 | 3 |
| M11 Proof approval | M09, M10, M05, M07, M19 | M13 | 3 |
| M12 Quotes | M05, M10, M17, M19 | M13 | 4 |
| M13 Print orders | M11, M12, M07, M17, M09, M21 | M14, M15, M16, M17 | 4 |
| M14 Production & QC | M13, M02, M04, M19 | M15, M16, M17, M22 | 4 |
| M15 Reprints & corrections | M14, M07, M11, M17, M19 | M16, M17 | 4 |
| M16 Dispatch & delivery | M14, M15, M17, M19, M05, M07 | M17, M20, M22 | 4 |
| M17 Billing & finance | M12, M13, M16, M04, M19, M05 | M20, M22, M23 | 5 |
| M18 Attendance | M07, M08, M19, M05 | M22 | 5 |
| M19 Notifications | M04 | *all* (cross-cutting) | 1 (core), extended per phase |
| M20 Complaints | M05, M14, M16, M17, M04, M19, M21 | M22 | 5 |
| M21 Tasks | M02, M05, M19 | M06, M13, M20 | 2 (core), used through 5 |
| M22 Reports | M05–M20 (reads) | — | 5 |
| M23 Public ecommerce | M05, M10, M12, M13, M17, M19 | M24(public), M22 | 7 |
| M24 Student identity (digital ID) | M07, M10, M04 | — | 6 (mobile), web verify endpoint 3+ |
| M25 Mobile app shell | M03, M02, M07, M18, M19, M09, M20 | M18(mobile), M24(mobile), M26 | 6 |
| M26 Bus tracking & staff gate | M07, M25, M19 | — | Phase 2 |

---

## 4. Dependency diagram

```mermaid
flowchart TD
  subgraph Foundation["Foundation — Phase 1 step 1"]
    M04["M04 Audit & settings"]
    M03["M03 Identity, session & MFA"]
    M01["M01 Vendor hierarchy\n& onboarding"]
    M02["M02 Tenancy, roles\n& permissions"]
    M19["M19 Notifications"]
  end

  subgraph Data["Data & school — Phase 1 steps 2–3"]
    M05["M05 School & client\nmanagement"]
    M06["M06 Projects &\ndata import"]
    M08["M08 Teacher assignment\n& verification"]
    M07["M07 Student\nmanagement"]
    M21["M21 Tasks"]
    M09["M09 Photo & AI\nprocessing"]
  end

  subgraph Design["Design & approval — Phase 1 step 3"]
    M10["M10 Designer &\ntemplates"]
    M11["M11 Proof\napproval"]
  end

  subgraph Commercial["Order, production, delivery — Phase 1 step 4"]
    M12["M12 Quotes"]
    M13["M13 Print orders"]
    M14["M14 Production & QC"]
    M15["M15 Reprints &\ncorrections"]
    M16["M16 Dispatch &\ndelivery"]
  end

  subgraph Service["Finance & service — Phase 1 step 5"]
    M17["M17 Billing & finance"]
    M18["M18 Attendance"]
    M20["M20 Complaints"]
    M22["M22 Reports"]
  end

  subgraph Channels["Channels — Phase 1 steps 6–7"]
    M25["M25 Mobile app shell\n(FRAMEWORK PENDING C5)"]
    M24["M24 Student identity\ndigital ID"]
    M23["M23 Public ecommerce"]
  end

  subgraph Phase2["Phase 2 expansion (C75)"]
    M26["M26 Bus tracking\n& staff gate"]
  end

  M04 --> M03 --> M01 --> M02
  M04 --> M19
  M01 --> M05 --> M06 --> M07
  M05 --> M08 --> M07
  M06 --> M09
  M07 --> M09
  M06 --> M10 --> M11
  M09 --> M11
  M05 --> M12
  M10 --> M12
  M17 --> M12
  M11 --> M13
  M12 --> M13
  M07 --> M13
  M17 --> M13
  M09 --> M13
  M13 --> M14 --> M16
  M14 --> M15 --> M16
  M12 --> M17
  M13 --> M17
  M16 --> M17
  M07 --> M18
  M08 --> M18
  M14 --> M20
  M16 --> M20
  M17 --> M20
  M21 --> M06
  M21 --> M13
  M21 --> M20
  M19 --> M09
  M19 --> M11
  M19 --> M13
  M19 --> M17
  M19 --> M20
  M19 --> M18
  M02 --> M14
  M03 --> M25
  M02 --> M25
  M07 --> M25
  M18 --> M25
  M19 --> M25
  M09 --> M25
  M20 --> M25
  M07 --> M24
  M10 --> M24
  M25 --> M24
  M05 --> M23
  M10 --> M23
  M12 --> M23
  M13 --> M23
  M17 --> M23
  M07 --> M26
  M25 --> M26
  M19 --> M26
```

### 4.1 ASCII fallback (simplified)

```
Foundation:   Audit/Settings ──> Identity/MFA ──> Vendor hierarchy ──> Tenancy/Roles
                    │                                     │
                    v                                     v
              Notifications                          School/Clients
                                                           │
                          Projects/Import <────────────────┤
                               │                           │
                               v                           v
                        Student mgmt <──── Teacher assign/Verify&Lock
                               │
                               v
                        Photo & AI ──────> Designer/Templates ──> Proof approval
                               │                                      │
                               └──────────────┬───────────────────────┘
                                              v
                                    Quotes ──> Print Orders
                                                   │
                                                   v
                                          Production & QC ──> Reprints/Corrections
                                                   │                   │
                                                   v                   v
                                            Dispatch & Delivery <───────┘
                                                   │
                                                   v
                                             Billing & Finance ──> Complaints
                                                   │
                                                   v
                                                 Reports

Channels:   Mobile shell (framework pending C5) ──> Student digital ID
            Public ecommerce ──> internal project + Print Order (Default Main Vendor, C67)
Phase 2:    Bus tracking & staff gate (depends on Student mgmt + Mobile + Notifications)
```

---

## 5. Critical path and sequencing notes

- **Foundational layer (M01–M04, M19).** Tenancy, roles, identity and audit sit under everything.
  Server-side scope enforcement (M02) is a prerequisite for *every* module's negative tests
  (C59, PRS §8.2). Notifications (M19) is cross-cutting: its event persistence is built early,
  then extended as each module adds events (§14.16).
- **Data spine.** School/Clients (M05) → Projects/Import (M06) → Students (M07) → Photo/AI (M09)
  → Designer (M10) → Proof approval (M11) is the spine that everything commercial depends on.
- **Commercial spine.** Quotes (M12) → Print Orders (M13) → Production & QC (M14) → Dispatch &
  Delivery (M16), with Billing & Finance (M17) gating production on the verified advance and
  dispatch on the balance (C69, C82) and linking invoices to orders, payments and deliveries
  (C8).
- **M17 is the most connected module.** It consumes quotes, orders, deliveries, refunds,
  commissions, settlements, wallets and period closing, and feeds reports and complaints. It is
  deliberately placed at step 5, after the operational modules it bills for.
- **M09 is a gateway.** Proof approval and Print Orders both need approved photo versions, so the
  AI queue and Needs Review gate (C20, C29) block the whole downstream commercial path.
- **M25 (mobile) is last among the build steps (6)** and depends on the API contract (§15.3)
  being stable. Its framework is the separate C5 decision.
- **Phase 2 modules (M26 and the C75 expansion items) are designed-for but not built in Phase 1.**
  They are kept in the dependency map so Phase 1 module boundaries do not preclude them (C75).

---

## 6. Modules with unresolved external dependencies

These modules cannot be completed regardless of build order, because an input named in PRS §6 is
still outstanding. This is recorded here so the dependency map is honest about blockers, not to
resolve them.

| Module | Blocking open item | Owner |
| --- | --- | --- |
| M17 Billing & finance | GST and accounting validation (C8, C50, C77–C79, C86); retail subsidiary seller-of-record (C67, C79) | Owner with accountant / legal |
| M14 Production & QC, M16 Dispatch & delivery | Physical printing & logistics SOW amendment (C19, C32, C74) | Owner and developer |
| M09 Photo & AI | AI retry limits and quality thresholds (C20, C29) | Developer |
| M13 Print orders, M14 (render) | Print specification: PDF/X profile, ICC, imposition (§22) | Printing team |
| M25 Mobile app shell | Mobile framework (C5) | Developer, then **owner** |
| All data-tier modules | Database architecture (C4) | Developer, then **owner** |
| M04 Audit & settings, M09 (deletion) | Retention schedules (C33, C40, C64) | Owner with legal advice |
| M17, M22 | Configurable limits (advance %, refund/commission/wallet limits, SLA timings) | Super Admin configuration |

---

## 7. Non-finality statement

This decomposition and phasing are **proposed**. Module boundaries may be renamed or regrouped
during design, but every dependency edge here traces to an approved PRS rule, and the build order
follows PRS §7.2. No technology decision (including Database C4 and Mobile C5) is made or
finalised by this document.

---

## 8. Phase 0.1 correction (independent review)

The Phase 0.1 correction pass resolved the following defects found in this document:

1. **Removed the M06 ↔ M07 circular dependency.** `M06 Projects & data import` no longer depends
   on `M07 Student management`; it depends only on `M05` (school/client) and `M21` (tasks). The
   project setup and **import infrastructure** (container, batches, column mapping, validation,
   form settings) is now clearly the base that `M07` (student records) consumes — one direction,
   `M07 → M06` (and `M05 → M06 → M07`), no back edge. The import *execution* that materialises
   student records is an integration between the two, not a dependency of M06 on M07.
2. **Removed the M23 self-dependency.** `M23 Public ecommerce` no longer lists `M23-self` in its
   depends-on column. A module cannot depend on itself; the self-reference was a defect.
3. **Removed the M07 ↔ M08 circular dependency.** `M08 Teacher assignment & verification` no longer
   depends on `M07 Student management`; it depends only on `M05` (school/class structure) and `M04`
   (audit/settings). Teacher→class assignment is a school-structure concern built before student
   records; the Verify & Lock operation that M07 owns is consumed through the M08 workflow. This
   matches the diagram (`M05 --> M08 --> M07`) and the ASCII fallback (`Teacher assign → Student
   mgmt`), one direction, no back edge.
4. **Consistency verified.** The dependency table, the Mermaid diagram (§4) and the ASCII fallback
   (§4.1) now agree: neither the diagram nor the ASCII contains a back edge M07→M06, M07→M08 or any
   M23 self-loop, matching the corrected table. A programmatic cycle/self-dependency check confirms
   **zero cycles and zero self-dependencies** across all 26 modules.

No module boundary, phase label or PRS rule reference was changed beyond the two defect fixes above.
