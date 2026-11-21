# EdumID — Database Technology Comparison (PRS Decision C4)

| Field | Value |
| --- | --- |
| Document | 06_Database_Technology_Comparison.md |
| Workstream | Phase 0 — Architecture |
| Author role | EDUMID-ARCHITECT |
| PRS decision | **C4 — Database architecture.** "Developer's choice. The developer must submit a written comparison of MongoDB, PostgreSQL or a hybrid covering performance, workload, tenant isolation, backup and recovery, maintenance cost, Node.js and Flutter integration, and hosting cost. No database is approved until the owner approves the recommendation." |
| Status | **PROPOSED — NOT APPROVED.** Requires owner approval before any affected part is built (PRS §6). |

> **This is a recommendation, not a decision.** PRS C4 and the open question OQ-01 place the
> final database choice with the owner. Nothing here is final. The backend schema and migrations
> are blocked on this approval (`12_OPEN_QUESTIONS.md`, OQ-01).

---

## 1. What the database must actually support

The requirements below are taken from the approved PRS decisions and the proposed data
dictionary (PRS §17). They drive the scoring.

### 1.1 Workload and data shape

- **Strongly relational, transactional core.** Orders, quotes, invoices, payments, ledgers,
  commissions, settlements, wallets, credit notes, production jobs, QC records, deliveries,
  complaints and audit events all relate to each other through foreign keys and must stay
  consistent (C8, C18, C31, C38, C70–C87).
- **Money and multi-step state machines.** Project, Quote, Print Order, Production Job, Student
  and Payment each have their own state machine (PRS §5.2). Transitions must be atomic and
  guarded (e.g. production gated on verified advance, dispatch gated on balance — C69, C82).
- **Append-only ledgers.** `wallet_ledger` is append-only (PRS §17); financial periods close
  and become read-only with corrections only via adjustment entries (C85). Issued invoices are
  never silently overwritten (C8, C81).
- **Idempotent financial events.** `payments.gateway_event_id` is unique for idempotent
  webhooks (PRS §17); duplicate callbacks must not create duplicate payments or wallet credits
  (C87). This needs a unique constraint plus a transaction.
- **High-volume, append-heavy audit.** `audit_events` is append-only (actor, role, action,
  entity, before, after, reason, ip) and grows with every sensitive action.
- **Structured variable data.** `students.custom_fields`, `public_orders.config` and
  `public_orders.design_json` are JSON (PRS §17). Templates carry design JSON.
- **Scale.** Projects of 50,000+ student records must browse, group and preview without
  crashing (PRS §25); target throughput is about 50,000 ID cards per day and a 10,000-record
  PDF in under 8 seconds (C21).

### 1.2 Tenancy and isolation

- Tenant-owned tables carry `owner_vendor_id`; school-owned tables carry `client_id`; row-level
  scoping uses those columns (PRS §17).
- A client has one owning Vendor and a separate servicing Vendor (C53); each campus is an
  independent school with no cross-campus access by default (C22).
- Isolation must be enforced on the server for every request, with cross-tenant negative tests
  (C59, PRS §8.2). Row-level security is a strong defence-in-depth layer here.

### 1.3 Backup and recovery

- Full backup daily, incrementals more often, RPO max 15 minutes, RTO within 4 hours, daily
  backups kept 30 days and monthly 12 months, encrypted and off-site, monthly restore tests
  (C58). **Feasibility and cost still need validation (OQ-04).**

### 1.4 Integration

- Backend is Node.js with NestJS (confirmed); the mobile client is the C5 recommendation.
  The database must integrate cleanly with a Node.js/TypeScript ORM ecosystem.
- AI photo jobs run through Redis + BullMQ (C20) — the queue, not the primary database, is the
  integration point for the AI worker.

---

## 2. Options compared

Three options are compared, matching the PRS C4 requirement to cover PostgreSQL, MongoDB and a
third credible candidate. A fourth "hybrid" pattern is assessed as a variant rather than a
separate engine, since the PRS names it as an option.

| # | Option | Description |
| --- | --- | --- |
| A | **PostgreSQL** (self-hosted on the confirmed Hostinger VPS, or a managed equivalent) | Relational with strong JSONB support |
| B | **MySQL / MariaDB** | Relational, widely hosted |
| C | **MongoDB** | Document store |
| D | **Hybrid** — relational core (PostgreSQL) + MongoDB or equivalent for high-volume append-only logs/audit only | The PRS v1.0 draft suggested "PostgreSQL for core, MongoDB for logs only"; this draft position was **superseded and is now open (C4)** — listed here only as a candidate for the owner to weigh |

> Note on D: PRS §4 explicitly supersedes the v1.0 draft line "PostgreSQL recommended, MongoDB
> for logs only" with "Open; developer comparison required (C4)". The hybrid is therefore
> presented as an option to be approved or rejected, not as a default.

---

## 3. Scoring

Scoring is 1 (poor) – 5 (excellent) against EdumID's actual requirements in §1. Weights reflect
the PRS's emphasis on transactional integrity, isolation and recoverability.

| Criterion (weight) | A. PostgreSQL | B. MySQL/MariaDB | C. MongoDB | D. Hybrid (PG core + doc for logs) |
| --- | --- | --- | --- | --- |
| Fit to EdumID data model (rels, FKs, versioning) (×3) | 5 | 4 | 2 | 5 |
| Transactional integrity for orders/finance (ACID, guarded transitions) (×3) | 5 | 4 | 2 | 5 |
| JSON needs (custom_fields, design_json, config) (×2) | 5 | 3 | 5 | 5 |
| Multi-tenant isolation support (row-level security) (×3) | 5 | 3 | 2 | 5 |
| Scalability & performance at 50k cards/day, 50k+ record projects (×2) | 4 | 4 | 4 | 4 |
| Backup & recovery fit (RPO 15 min / RTO 4 h, PITR) (×2) | 5 | 4 | 4 | 3 (two systems to back up) |
| Hosting cost on confirmed VPS (×2) | 5 | 5 | 4 | 3 (second store to host) |
| Dev availability & Node/TypeScript ecosystem (×2) | 5 | 4 | 4 | 3 (two ORMs/clients) |
| Maintenance & operational simplicity (×2) | 4 | 4 | 4 | 2 (two engines to run, secure, monitor, restore-test) |
| Flutter/mobile integration (client talks to API, not DB) (×1) | 5 | 5 | 5 | 5 |
| **Weighted total (max 110)** | **106** | **86** | **73** | **90** |

### 3.1 How the weighted total is derived

The weighted total is the sum of each criterion's raw score (1–5) multiplied by its weight. The
weights sum to 22, so the maximum possible weighted total is 110.

---

## 4. Option-by-option trade-offs

### A. PostgreSQL — recommended

**Strengths for EdumID**
- Full ACID transactions with serialisable isolation and `SELECT … FOR UPDATE` / advisory
  locks, which map directly onto the guarded state machines and payment/production gates
  (C13, C18, C69, C82).
- Row-Level Security gives defence-in-depth for `owner_vendor_id` / `client_id` tenancy
  (C53, C22, C59) on top of backend query scoping.
- JSONB handles `custom_fields`, `design_json` and `config` with indexing, so the relational
  core and the variable data live in one consistent, transactional store (PRS §17).
- Point-in-time recovery and streaming/continuous archiving fit the RPO 15-minute / RTO 4-hour
  targets (C58) — subject to the separate feasibility/cost validation (OQ-04).
- Mature Node.js/TypeScript ecosystem (e.g. TypeORM, Prisma, Knex) — a clean fit with the
  confirmed NestJS backend.
- Append-only `audit_events` and `wallet_ledger` suit PostgreSQL's write throughput and can be
  partitioned by date if volume demands it.

**Trade-offs / risks**
- Self-hosting on the confirmed VPS means the team owns tuning, replication and backup
  operations; a managed option would reduce that burden at higher recurring cost.
- JSONB is excellent for semi-structured data but is not a reason to abandon relational
  modelling; the PRS dictionary is already relational, so this is a good fit rather than a
  compromise.

### B. MySQL / MariaDB

**Strengths** — very widely hosted and familiar; strong read performance; low hosting cost;
large talent pool; adequate for many of the transactional needs.

**Trade-offs / risks**
- Weaker story than PostgreSQL for advanced JSON (no JSONB-equivalent indexing depth), which
  EdumID needs for `custom_fields` and design/config JSON.
- Row-level security is not a native first-class feature comparable to PostgreSQL's, so
  multi-tenant isolation leans more heavily on application-layer scoping alone (C59 wants
  defence-in-depth).
- Some transactional/isolation behaviours (e.g. default isolation nuances) need careful
  configuration to guarantee the guarded finance/order transitions.

### C. MongoDB

**Strengths** — flexible schema for variable `custom_fields` and `design_json`; good
write throughput for append-only audit; horizontal scalability; a single store for
document-shaped data.

**Trade-offs / risks**
- Multi-document ACID transactions exist but are not the natural default and are more costly;
  EdumID's core is heavily relational and transactional (orders → invoices → payments →
  ledgers → commissions), so this works against the grain (C8, C70–C87).
- Enforcing relational integrity, unique financial constraints (idempotent webhooks, C87) and
  append-only ledgers is harder without schema-level constraints.
- Row-level multi-tenant isolation is entirely application-enforced; no native RLS equivalent.
- The PRS data dictionary (§17) is expressed relationally with foreign-key-shaped references;
  a document model would require re-deriving integrity guarantees in code.

### D. Hybrid (relational core + document store for logs/audit only)

**Strengths** — keeps a transactional relational core (all the benefits of A) while offloading
very high-volume append-only audit/logs to a store tuned for write throughput.

**Trade-offs / risks**
- Two engines to host, secure, monitor, back up and **restore-test monthly** (C58), which
  raises operational complexity and cost on a single confirmed VPS.
- Cross-store consistency and a two-system restore path complicate the RPO/RTO guarantee.
- It reintroduces the superseded v1.0 draft position, so it needs explicit owner approval to
  be adopted rather than being a default.

---

## 5. Recommendation

> **PROPOSED — NOT APPROVED. Subject to owner approval of PRS decision C4.**

- **Recommended primary database: PostgreSQL**, self-hosted on the confirmed Hostinger KVM2 VPS
  (or a managed PostgreSQL if the C58 backup feasibility/cost validation shows self-hosted
  restore testing is not sustainable).
- **Not recommended as the primary store: MongoDB** — EdumID's core workload is relational and
  transactional, and PostgreSQL serves the JSON needs (`custom_fields`, `design_json`,
  `config`) within one consistent, transactional, RLS-capable store.
- **Hybrid:** hold as a *future* option only if audit/log volume demonstrably outgrows the
  relational store after launch. Do **not** introduce a second engine at Phase 1; it doubles the
  C58 restore-test and RPO/RTO burden for a benefit that is not yet evidenced.
- **Redis remains the queue/cache** (confirmed for AI jobs, C20) — it is not a candidate for the
  system of record.

### 5.1 Why PostgreSQL, in one paragraph

EdumID's system of record is a set of interlocking financial and operational state machines with
hard consistency rules (idempotent payments, append-only ledgers, immutable invoices, guarded
production and dispatch gates). Those rules are cheapest and safest to guarantee in a relational
engine with real transactions and constraints. The same engine also covers EdumID's semi-
structured needs through JSONB, and its row-level security adds a second isolation layer behind
the mandatory backend scoping (C59). PostgreSQL meets the RPO/RTO targets via point-in-time
recovery, integrates cleanly with the confirmed NestJS/TypeScript backend, and runs on the
already-confirmed VPS at no extra licence cost.

### 5.2 Conditions and follow-ups on this recommendation

1. **Owner approval of C4 is required** before any schema or migration work begins (OQ-01).
2. **Backup feasibility and cost (C58 / OQ-04)** must be validated — including whether
   self-hosted PostgreSQL on the confirmed VPS can meet RPO 15 minutes / RTO 4 hours with
   monthly restore tests, or whether a managed option is required.
3. **Isolation mechanism** (row-level security plus backend scope enforcement) will be designed
   after approval and verified with cross-tenant negative tests (C59, PRS §8.2).
4. **Performance benchmark (C21)** — database load is one of the documented load-test
   dimensions; the fixed benchmark profile must be recorded before measuring.
5. **Retention and secure deletion (C33, C40, C64 / OQ-07)** — backup-expiry and personal-data
   retention periods need legal input; the photo-erasure-on-soft-delete requirement (C6, C40)
   must be honoured across the database, object storage, caches and backups.

---

## 6. Explicit non-finality statement

This document **proposes** a database technology. It does **not** approve one. Per PRS C4, §6 and
`12_OPEN_QUESTIONS.md` (OQ-01): *"No database is approved until the owner approves the
recommendation."* The schema, migrations and the isolation mechanism are **blocked** until that
approval is given. No part of the backend data layer should be treated as final on the basis of
this document alone.
