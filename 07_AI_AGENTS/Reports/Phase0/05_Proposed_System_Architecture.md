# EdumID — Proposed System Architecture (Phase 0)

| Field | Value |
| --- | --- |
| Document | 05_Proposed_System_Architecture.md |
| Workstream | Phase 0 — Architecture |
| Author role | EDUMID-ARCHITECT |
| Status | PROPOSED — for owner review. Two components (Database, Mobile) are RECOMMENDATIONS PENDING OWNER APPROVAL. |
| Authoritative source | `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026) |
| Related | `06_Database_Technology_Comparison.md` (C4), `07_Mobile_Technology_Comparison.md` (C5), `08_Module_Dependency_Map.md` |

> **Read this first.** This document proposes a high-level architecture only. It does **not**
> lock in any technology. Per PRS decisions **C4** and **C5**, the database and the mobile
> framework remain **open** and are submitted here as written recommendations that require
> owner approval before any affected part is built (PRS §6, Open items). No layer in this
> document is final until the owner approves it.

---

## 1. Purpose and scope

This document describes the proposed shape of the EdumID platform: its layers, its services,
and how the web backend, web frontend, mobile app, AI photo service, print engine, notifications
and third-party integrations fit together.

It is a Phase 0 planning artefact. It is derived strictly from the approved PRS decisions
(87 decisions, sections 1–26) and the approved decision register. It introduces **no new
product behaviour**. Where the PRS marks something as proposed engineering design (for example
the web API in §20) or as an open item, this document carries that same status forward rather
than resolving it.

### 1.1 In scope

- Layered architecture and service boundaries.
- Web backend and web frontend (internal portal + public commerce site).
- Mobile application (Android first, iOS-compatible).
- AI photo processing service and queue.
- Print engine (PDF render) integration.
- Notifications service.
- Third-party integrations (payments, messaging, storage, courier).
- Cross-cutting concerns: multi-tenant isolation, authorisation, audit, offline sync.

### 1.2 Out of scope

- Any final technology selection (see §8, pending decisions).
- Detailed database schema (a proposed dictionary exists in PRS §17; it is engineering
  design, not approved schema).
- Physical printing facilities, staffing and courier operations — these are an operational
  service specified separately (C19, C32, C74) and are **blocked on a formal SOW amendment**.
- GST/legal validation of finance, settlement and seller-of-record arrangements — blocked on a
  qualified accountant (C8, C50, C77–C79, C86).

---

## 2. Architectural principles (from the PRS, not invented)

These are restated from PRS §2.3, §5.6 and the approved decisions. They bind every module.

1. **Tenant isolation is enforced in the backend.** Every query and mutation is scoped to the
   authenticated identity and its server-side relationships. Client-supplied school, vendor,
   client or project IDs are treated as untrusted hints only (PRS §15.1, BR-014, C59).
2. **Visibility is not ownership.** A Main Vendor may *view* Sub Vendor records for fulfilment
   but does not own or control them (C11, BR-005).
3. **Separate steps and separate state machines.** Proof approval, quote acceptance, Print
   Order confirmation, production release and printing start are distinct actions with distinct
   permissions and audit records (C13, C18). Project, Quote, Print Order, Production Job and
   Student each keep their own state machine (PRS §5.2).
4. **Roles are permission bundles scoped by tenant, client, project, class or assignment**
   (C23, C73).
5. **History is preserved.** Approved templates and printed data are versioned, not overwritten.
   Issued invoices are never silently overwritten (C8, C81).
6. **Asynchronous by default for heavy work.** AI photo processing, imports and PDF rendering
   run as background jobs; uploads never wait for AI (C20, C21).
7. **Server-verified money.** A payment is Successful only after server-side gateway
   verification; duplicate callbacks are ignored; the browser redirect is never proof of payment
   (C48, C87, BR-014).
8. **Auditability of sensitive actions** (C59, C6, C47, C70).

---

## 3. Proposed layered architecture

| Layer | Responsibility | Confirmed / Proposed |
| --- | --- | --- |
| Presentation — Public web | Public commerce site, shared designer, guest checkout and order tracking | Stack confirmed (PRS §2.4); page behaviours per §16 |
| Presentation — Internal web portal | Vendor, Sub Vendor, Super Admin, Production, Designer, Accountant, School (Principal/Teacher/Staff) portals | Stack confirmed |
| Presentation — Mobile app | Principal, Teacher, Student/Parent, School Staff, Vendor Field Executive | **Framework = RECOMMENDATION PENDING APPROVAL (C5)** |
| API / Application layer | HTTP API, authorisation, validation, orchestration, idempotency, pagination | Backend framework confirmed (NestJS); endpoint design **proposed** (§20) |
| Domain / business logic | State machines, business rules, permission scoping, document generation logic | Proposed decomposition |
| Background workers | AI photo jobs, imports, PDF render, notification delivery, webhooks, reconciliation | Queue confirmed (Redis + BullMQ for AI, C20) |
| Data layer | Relational/document store, object storage, cache/queue store | **Database = RECOMMENDATION PENDING APPROVAL (C4)**; object storage confirmed |
| Integrations | Payments, messaging, courier, analytics | Providers confirmed; credentials pending from client (PRS §6) |

### 3.1 Component diagram

```mermaid
flowchart TB
  subgraph Clients["Client surfaces"]
    PUB["Public commerce site\n(Next.js 15 + React + Tailwind + Fabric.js 6)"]
    WEB["Internal web portal\n(Super Admin, Vendor, Sub Vendor,\nProduction, Designer, Accountant, School)"]
    TAB["Tablet UI\n(Production Manager / Operator)"]
    MOB["Mobile app — Android first, iOS-compatible\nFRAMEWORK PENDING APPROVAL (C5)\nPrincipal / Teacher / Student / Staff / Field Executive"]
  end

  subgraph Edge["Edge"]
    CF["Cloudflare\nDNS, TLS, CDN, WAF"]
  end

  subgraph App["Application tier — Node.js + NestJS (confirmed)"]
    API["REST API /api/v1\nAuthn/Authz, validation,\nidempotency, pagination,\nserver-side tenant scoping"]
    AUTH["Identity & session service\n(OTP, MFA, 15-min tokens,\nrotating refresh, revocation)"]
    TEN["Tenancy & permission service\n(vendor / school / project / class scope)"]
    DOC["Document service\n(quote, invoice, receipt,\ncredit note, payment link)"]
  end

  subgraph Workers["Background workers — Redis + BullMQ (confirmed for AI, C20)"]
    AIQ["AI photo worker\n(InsightFace buffalo_l + Rembg u2net/u2net_human)"]
    IMP["Import worker\n(Excel/CSV mapping & validation)"]
    PDF["PDF render cluster\n(Puppeteer 16 workers + PDF-lib)"]
    NOTIF["Notification dispatcher\n(FCM, email, SMS, WhatsApp)"]
    PAY["Payment webhook & reconciliation worker"]
    SYNC["Offline sync processor\n(idempotency, conflict flagging)"]
  end

  subgraph Data["Data tier"]
    DB["Primary database\nRECOMMENDATION PENDING APPROVAL (C4)"]
    CACHE["Redis\n(queue + cache)"]
    OBJ["Object storage — S3 / DO Spaces\n(private, signed temporary URLs)"]
  end

  subgraph Ext["External integrations"]
    RZP["Razorpay\n(server-verified webhooks)"]
    MSG["WhatsApp Business API,\nSMTP/SendGrid/SES,\nTwilio/MSG91"]
    CUR["Courier / Shiprocket\n(optional tracking)"]
    AN["GA4 / Meta Pixel"]
    CHAT["Live chat\n(Tawk.to / Crisp)"]
  end

  HOST["Hosting — Hostinger KVM2 VPS (confirmed)"]

  PUB --> CF
  WEB --> CF
  MOB --> CF
  TAB --> CF
  CF --> API
  API --> AUTH
  API --> TEN
  API --> DOC
  API --> AIQ
  API --> IMP
  API --> PDF
  API --> NOTIF
  API --> PAY
  MOB --> SYNC
  SYNC --> API
  AIQ --> CACHE
  IMP --> CACHE
  PDF --> CACHE
  NOTIF --> CACHE
  PAY --> CACHE
  API --> DB
  API --> OBJ
  AIQ --> OBJ
  PDF --> OBJ
  DOC --> OBJ
  API --> RZP
  NOTIF --> MSG
  API --> CUR
  PUB --> AN
  PUB --> CHAT
  App --> HOST
  Workers --> HOST
  Data --> HOST
```

---

## 4. Service and component responsibilities

### 4.1 Web backend (Node.js + NestJS — confirmed)

The backend is the single enforcement point. Confirmed by PRS §2.4. Proposed responsibilities:

- **API gateway concerns** — Bearer-token authentication; permission-key, tenant-scope and
  assignment-scope checks before any data access; pagination (default 50, max 200);
  `Idempotency-Key` on imports, order creation, photo upload, reprint creation, payments and
  status transitions; optimistic locking via a version field on orders, quotes and templates;
  `202 Accepted` + job ID for long jobs; pre-signed upload URLs and short-lived signed download
  URLs (all per PRS §20.1, which is *proposed* engineering design).
- **Identity and session service** — two-stage sign-up with OTP and email verification, Main
  Vendor approval then Super Admin role assignment (C2, C41); MFA by role (C60); 15-minute
  access tokens with rotating refresh tokens and 365-day persistent login for Principal,
  Teacher and School Staff only (C61); revocation on password change, suspension, role change
  or incident (BR-029).
- **Tenancy and permission service** — resolves role and tenant on the server from the verified
  token and server-side relationships (owner_vendor_id / servicing_vendor_id / client_id / class
  assignment). This service is the reason cross-tenant requests return empty lists rather than
  another tenant's rows (C28, BR-014, PRS §20.1).
- **Document service** — the six financial document types with per-legal-seller numbering
  (C81, C78), at the triggers in C8 and C86. Issued documents are immutable; corrections use
  credit/debit notes. **Note:** GST treatment, invoice timing and seller-of-record arrangement
  require accountant validation before production deployment and are **blocked** (OQ-05).

### 4.2 Web frontend

Two confirmed-stack surfaces sharing one Fabric.js 6 designer library (PRS §14.5, §16):

- **Public commerce site** (Next.js 15 + React + Tailwind + Fabric.js 6): catalogue, product
  pages with live price calculator, 250+ template gallery, guest and registered checkout, and
  the idempotent public-order → internal project/Print Order handoff to the Default Main Vendor
  retail subsidiary (C67, C79).
- **Internal web portal**: the role-scoped working surfaces for Super Admin, Vendor, Sub Vendor,
  Production (web/tablet), Designer, Accountant, and the school side (Principal, Teacher,
  School Staff). Device/channel access per role follows C73 and PRS §5.1.

### 4.3 Mobile application — **RECOMMENDATION PENDING OWNER APPROVAL (C5)**

The PRS requires an Android application with iOS compatibility, a separate vendor-side Field
Executive role, offline data collection, real on-device camera capture, rooted-device blocking,
and role-scoped routes (PRS §15). The framework is **not** decided by this document.

The recommended candidate, with the full comparison, is in
`07_Mobile_Technology_Comparison.md`. Until the owner approves C5, the mobile layer is
described only by its **contract**, which is framework-independent:

- The mobile API contract in PRS §15.3 stays as documented regardless of framework.
- Every API call carries tenant context, but the server derives access from the authenticated
  identity; headers such as `x-school-code` and `x-client-id` are hints only (PRS §15.1).
- Offline collection uses an encrypted local store, per-record unique IDs, an idempotency key,
  and Pending / Syncing / Synced / Failed status, with conflicts flagged for review and never
  silently overwriting server data (C43, C68).
- Student identity features (QR verification via HMAC-signed token, watermarked PDF, native
  share, vCard) are mandatory for release (PRS §15.4).

### 4.4 AI photo processing service (queue confirmed, C20)

- Runs asynchronously through Redis + BullMQ, preferably in scheduled off-peak hours; uploads
  never wait for AI (C20).
- Face detection and auto-crop via InsightFace `buffalo_l`; background removal via Rembg
  `u2net` and `u2net_human` with automatic failover; self-hosted (PRS §2.4).
- Output is always 1:1 square (C3). Originals are never altered or deleted during processing
  (C33, C29).
- States: Queued, Processing, Success, Failed, Needs Review. A failing image never stops the
  batch; single failures retry independently. Uncertain results, poor crops, no face or multiple
  faces go to Needs Review and are never applied unapproved (C20, C29).
- **Open:** retry limits, retry intervals and numeric quality thresholds are developer
  recommendations to be tuned on real school photos (OQ-03). Not decided here.

### 4.5 Print engine integration (confirmed components, C21, PRS §22)

- Render path: approved template version (design JSON, bleed, DPI, canvas) + frozen student
  records and photo versions from the render manifest + print settings → validate → split into
  chunks across the worker pool (SOW: 16 Puppeteer workers) → render HTML→PDF per chunk with
  per-chunk progress and independent retry → assemble deterministically → apply bookmarks, crop
  marks, colour bars, ICC profile → store privately with a checksum written into the manifest
  → notify and offer a resumable download (PRS §22).
- At Print Order confirmation, freeze a render manifest of record IDs, field values, photo
  versions, template version and output checksum so reprint disputes can be resolved (PRS §22).
- Outputs: single bookmarked PDF, class/group-wise PDFs, individual PDFs, print-ready PDF
  (3 mm bleed, crop marks, colour bars, embedded ICC), watermarked sample proof.
- **Open:** the exact PDF/X profile and imposition are pending the printing team; the resumable-
  render behaviour at chunk boundaries must be defined before building; the 10,000-records-in-8-
  seconds target needs a documented fixed test profile (PRS §6, §22).

### 4.6 Notifications service (C17, C55, PRS §14.16)

- Durable notification events are persisted in the database **first**, then delivered through
  FCM push, email, SMS and WhatsApp asynchronously. A delivery failure never rolls back the
  business change.
- All 14 approved categories (PRS §5.7). In-app is mandatory for all supported events; email,
  SMS and optional WhatsApp are selected per event type and user preference.
- Retry failed sends with backoff, record provider status per channel, deduplicate repeated
  events, and allow SMS to fall back to WhatsApp (PRS §14.16).
- Channels and credentials are client-supplied (PRS §2.4, §24).

### 4.7 Integrations

| Integration | Purpose | Status |
| --- | --- | --- |
| Razorpay | Cards, UPI, net banking, wallets; server-verified idempotent webhooks (C87) | Provider confirmed; merchant keys pending from client |
| WhatsApp Business API | Optional channel, user-consent required (C55) | Credentials pending |
| Email (SMTP / SendGrid / SES) | Approvals, proofs, quotes, invoices, payments, complaints, account events (C55) | Provider choice to be configured |
| SMS (Twilio / MSG91) | OTPs, critical security alerts, urgent approvals, delivery updates (C55) | Credentials pending |
| FCM | Mobile push | Confirmed channel |
| Courier / Shiprocket (DTDC, Delhivery) | Optional tracking; delivery confirmation controlled by authorisation (C26, C46) | Optional; details pending |
| GA4 / Meta Pixel / live chat | Public site analytics and support | Public site only |
| Object storage (S3 / DO Spaces) | Originals, processed photos, PDFs, designs; private by default with signed temporary URLs | Confirmed |

---

## 5. Cross-cutting architecture concerns

### 5.1 Multi-tenant isolation

Tenancy is modelled on the columns the PRS §17 data dictionary already carries: tenant-owned
tables carry `owner_vendor_id`, school-owned tables carry `client_id`, and row-level scoping
uses those columns. A client has exactly one owning Vendor and a separate servicing Vendor
(C53). Every campus is an independent school with its own School Code and no cross-campus
access by default (C22). Isolation is a backend concern enforced on every request, with
cross-tenant negative tests (C59, PRS §5.6, §8.2). The concrete isolation mechanism (row-level
security vs. query-scope enforcement) depends on the C4 database decision and is therefore
**proposed, not final**.

### 5.2 Authorisation

Every protected endpoint checks a permission key, tenant scope and assignment scope before
touching data. Access to a module never implies create/edit/delete/approve rights within it
(BR-006). Admin permissions cannot exceed the granting user's own (BR-012). No user can promote
themselves to Super Admin; only the Primary Owner appoints Super Admins (C1, BR-013).
Authorisation is never left to the frontend (BR-014).

### 5.3 Audit

An append-only audit trail (`audit_events`: actor, role, action, entity, before, after, reason,
ip — PRS §17) records sensitive operations including deletions, QC decisions, reprint charges,
financial changes, permission and assignment changes, suspensions and photo erasure.

### 5.4 Security baseline

TLS everywhere; encryption at rest for sensitive fields and stored files; strong password
hashing; secure token generation, storage, expiry and revocation; secrets held apart from source
code and database records; private file storage with signed URLs; rooted-device blocking on
mobile (C42); security testing before launch and periodically after (C59, PRS §5.6). Demo
accounts and token-less sessions are removed from production (PRS §5.6, §23).

### 5.5 Backup and disaster recovery

Targets: full backup daily, incrementals more often, RPO max 15 minutes, RTO within 4 hours,
daily backups kept 30 days, monthly kept 12 months, encrypted and off-site, monthly restore
tests, covering database, photos, PDFs, designs and production records (C58).
**Open:** feasibility and cost must be validated by the developer before building (OQ-04).

### 5.6 Offline sync

Offline records and photos are kept in encrypted local storage. Unique IDs prevent duplicates.
Sync starts automatically on reconnect; failed uploads retry automatically; manual sync is
available; conflicting changes are flagged and never silently overwrite server data; temporary
local copies are removed securely after server confirmation (C43, C68). The server side is a
dedicated, idempotent sync processor (see diagram, §3.1).

### 5.7 Performance

Targets from C21: about 50,000 ID cards per day; PDF generation under 8 seconds for 10,000
records with a documented environment; PageSpeed above 90 on agreed key pages; bulk upload and
AI processing asynchronous so users keep working; single photo or PDF failures never stop a
batch. Load tests must cover concurrent users, simultaneous projects, database load, queue
processing and PDF generation, with results documented before acceptance.
**Open:** the fixed benchmark test profile (server, software, card design, output, procedure,
reporting) is pending and must be recorded before measuring (PRS §6, §22). The Hostinger KVM2
VPS named in the SOW should be tested early; if it cannot meet the target, a different target
or hardware must be agreed before commitment (PRS §22).

---

## 6. Proposed module decomposition

The platform is decomposed into independently manageable modules. The full dependency analysis —
including the dependency table, which modules block which, and the phase in which each is built —
is in `08_Module_Dependency_Map.md`. In summary, the modules are:

vendor hierarchy & onboarding · tenancy & permissions · school & client management · student
management · projects & data import · photo & AI processing · designer & templates · proof
approval · quotes · print orders · production & QC · reprints & corrections · dispatch &
delivery · billing & finance · attendance · notifications · complaints · tasks · reports ·
public ecommerce · student identity (digital ID) · bus tracking & staff gate (Phase 2) ·
audit & settings.

Build order follows PRS §7.2: decisions and architecture first, then identity and tenancy,
project and data, photos/design/proofs, order and production, finance and service, mobile,
public commerce and scale, and finally hardening and launch.

---

## 7. Dependencies and assumptions this architecture rests on

Needed from SHRI ENTERPRISES before affected parts can be built (PRS §6, §24): current database
schema and sample data for migration planning; Teacher data-entry web links; brand assets;
Google Play developer account; VPS and domains with SSL; Razorpay merchant account and keys;
WhatsApp Business API credentials or an approved third party; courier or Shiprocket details if
tracking is integrated; the 4K reference screencast used as the internal performance benchmark.

Assumptions (PRS §24): modern browsers (last two versions of Chrome, Firefox, Safari, Edge);
minimum 10 Mbps for bulk uploads; existing Flutter and web code used as a base only where it
meets the specification, with the gaps in PRS §23 rebuilt; Sub Vendor accounts single-seat at
launch (C54); mobile checks on iPhone 12, Galaxy S21 and iPad.

---

## 8. Open items that block finalising this architecture

Nothing below may be guessed (PRS §6). Each needs the named input before the related module is
built.

| Item | What is needed | Owner | Affects |
| --- | --- | --- | --- |
| **Database architecture (C4)** | Written comparison of MongoDB, PostgreSQL and a hybrid, then owner approval | Developer, then **owner** | Data layer, isolation mechanism, all persistence — see `06_Database_Technology_Comparison.md` |
| **Mobile framework (C5)** | Written comparison of Flutter, Kotlin, React Native and alternatives, then owner approval | Developer, then **owner** | Mobile layer — see `07_Mobile_Technology_Comparison.md` |
| GST and accounting (C8, C50, C77–C79, C86) | Validation of invoice timing, tax treatment, seller-of-record and settlement flow by a qualified GST professional | Owner with accountant | Document service, finance module |
| Physical printing and logistics (C19, C32, C74) | Formal SOW addendum (facilities, staff, machinery, materials, couriers, costs, timelines, acceptance) | Owner and developer | Production, dispatch, delivery modules |
| Retail subsidiary (C67, C79) | Confirmation that the subsidiary's registration and GSTIN support seller-of-record for all public orders | Owner with legal and GST advice | Public commerce handoff, finance |
| AI technical settings (C20, C29) | Retry limits, intervals and numeric quality thresholds tuned on real school photos | Developer | AI photo service |
| Backup feasibility (C58) | Infrastructure feasibility and cost for RPO 15 min / RTO 4 hours and the retention schedule | Developer | Data tier, DevOps |
| Performance benchmark (C21) | Test environment, hardware, worker count, card complexity, DPI, output quality, measurement method (median and p95, cold and warm) | Developer and owner | Print engine, hosting |
| Print specification | Bleed, crop marks, ICC profile, PDF/X profile, imposition confirmed with the printing team | Printing team | Print engine |
| Retention schedules (C33, C40, C64) | Documented backup-expiry and personal-data retention periods | Owner with legal advice | Data tier, deletion workflows |
| Other configurable limits | Advance %, refund limits, commission maximums, wallet/credit limits, SLA timings | Super Admin configuration | Finance, complaints |
| Client-side dependencies | See §7 | SHRI ENTERPRISES | Integrations, migration, benchmark |

---

## 9. Approval status of this document

| Component | Status in this document |
| --- | --- |
| Layering, service boundaries, responsibilities | PROPOSED |
| Web backend (Node.js + NestJS) | Confirmed by PRS §2.4; endpoint design proposed (§20) |
| Web frontend (Next.js 15 + React + Tailwind + Fabric.js 6) | Confirmed by PRS §2.4, §16 |
| Queue (Redis + BullMQ for AI photo jobs) | Approved (C20) |
| Object storage (S3 / DO Spaces, private, signed URLs) | Confirmed by PRS §2.4 |
| PDF engine (Puppeteer cluster + PDF-lib) | Confirmed by PRS §2.4 |
| AI models (InsightFace buffalo_l, Rembg) | Confirmed by PRS §2.4 |
| Payments (Razorpay, server-verified webhooks) | Confirmed by PRS §2.4 |
| Messaging providers | Confirmed channels; credentials pending |
| Hosting (Hostinger KVM2 VPS + Cloudflare) | Confirmed by PRS §2.4 |
| **Database** | **RECOMMENDATION PENDING OWNER APPROVAL (C4) — not locked** |
| **Mobile framework** | **RECOMMENDATION PENDING OWNER APPROVAL (C5) — not locked** |

No technology in this document is final until the owner approves it, and the database and mobile
framework cannot be finalised until the written comparisons in the companion documents are
approved.
