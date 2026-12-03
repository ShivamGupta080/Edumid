# EDUMID — M1 POSTGRESQL DATABASE DESIGN PROPOSAL

> M1 implementation specification · 21 Nov 2026 · **Planning/design only — no code, no migration.**
> Authoritative source: PRS §17 (data model), ADR-001 (PostgreSQL APPROVED, C4), §2.3, §5.6 (isolation).
> Status: **PROPOSED DESIGN** — subject to owner review; not a Phase 1 authorization.

## 1. Scope
Design proposal for the PostgreSQL database that implements the PRS data model. This documents
structure and rules so Phase 1 can build to it. It is **not** a migration and creates **no schema**.

## 2. Technology (ADR-001 approved)
- PostgreSQL (self-hosted on the confirmed Hostinger KVM2 VPS, or managed if the C58 study shows it).
- `uuid` primary keys (id UUID), `timestamptz` for created_at/updated_at/deleted_at.
- `JSONB` for `custom_fields`, `design_json`, `mapping_profile` and other variable payloads (C4 fit).
- Defence-in-depth isolation: **application-layer scoping PRIMARY (C59-mandated) + PostgreSQL RLS SECOND line** (C59 RULED, owner 03 Dec 2026 — see doc 03).
- Point-in-time recovery (PITR) to meet RPO 15 min / RTO 4 h — **C58 RULED (03 Dec 2026): measured PITR/restore drill first, then decide managed vs self-hosted; targets UNVERIFIED until the drill** (see `PreM1_Review/04` §8).

## 3. Schema groups (from PRS §17 — developers may rename, must preserve rules)

| Group | Core tables | Notes |
| --- | --- | --- |
| Identity & tenancy | vendors, vendor_applications, users, roles, permissions, role_permissions, otp_challenges, sessions, pm_assignments, audit_events | vendor_applications + approval history (C2/C41); Primary Owner flag (C1) |
| Clients & students | clients, client_transfer_requests, projects, classes, teacher_assignments, students, form_settings, import_batches, photo_assets, attendance | clients.servicing_vendor_id (C53); soft-delete reason/actor/timestamp (C6/C40) |
| Design → production | templates, template_versions, project_groups, proofs, proof_reviews, products, quotes, quote_items, print_orders, production_jobs, production_stage_events, qc_records, reprint_requests, correction_requests, deliveries | approved template versions immutable (C25); quote acceptance record locks pricing (C18) |
| Finance & service | invoices, payments, wallets, wallet_ledger, credit_notes, commissions, complaints, tasks, notifications, system_settings, public_orders | payments.gateway_event_id unique (idempotent, C87); separate ledgers (C80) |

## 4. Additions the approved decisions require (from PRS §17)
- clients.servicing_vendor_id (C53); vendor_applications with linked Main Vendor, requested/final role, approval history (C2, C41).
- Primary Owner flag on one platform user (C1); MFA enrolment, recovery codes, trusted devices (C60); persistent-login flag and token rotation records (C61).
- Student soft-delete reason/actor/timestamp + photo-erasure log incl. backup expiry (C6, C33, C40).
- qc_records.disposition + cost-liability; reprint_requests charge responsibility + rate source (C31, C38, C57).
- Print Order status values (C10); separate quote-acceptance record (C18).
- Delivery acknowledgement at Production Manager/vendor/Principal/Teacher levels (C26).
- complaints.priority, response/resolution deadlines, escalation history, reopen window (C44, C56).
- Document types + per-seller numbering + GST settings; payment statuses Initiated/Pending/Successful/Failed/Cancelled (C81, C78, C87).
- Separate ledgers (customer payments, vendor collections, Sub Vendor payables, platform fees, commissions, refunds, wallets); settlement requests; financial periods + adjustment entries (C80, C77, C85).
- sales_person attribution + commission eligibility (C71, C72).
- Verify & Lock guard (`student.lock`): after a Teacher locks a class, ordinary editing of Admission Number stops; later changes via change request (C7, C24).
- Offline record IDs + sync status for mobile collection (C43, C68).

## 5. Design rules
- Every table: id (UUID), created_at, updated_at, created_by; removable business records: deleted_at.
- Tenant-owned tables: owner_vendor_id; school-owned tables: client_id. RLS uses these columns.
- Append-only where the PRS requires: audit_events, wallet_ledger, production_stage_events, import_batches history.
- Optimistic locking via a `version` field on orders, quotes, templates (PRS §20.1 Concurrency).
- Enforce `payments.gateway_event_id` unique (idempotent webhooks, C87).
- **Separate status fields per entity** — Project, Quote, Print Order, Production Job and Student each have their OWN status column/state machine; never one shared status field (§2.3). Print Order status line is separate from production stages (C10).
- **Issued invoices are immutable** (C8) — never overwritten; a change is a credit note + re-invoice, both audited.
- **Vendor code uniqueness** (mID1008+, never reused) and **school-code normalization/uniqueness** (C22 — every campus an independent school).

## 6. Open items (not decisions)
- ~~RLS approach finalization~~ — **C59 RULED (owner, 03 Dec 2026): defence-in-depth — application-layer scoping PRIMARY + PostgreSQL RLS SECOND line** (see §2 + doc 03).
- C58 backup feasibility (self-hosted vs managed; RPO/RTO) — **RULED: measured PITR/restore drill first, then decide; targets UNVERIFIED until the drill.**
- Performance benchmark profile (C21) — before measuring.

## 7. Non-finality
Design proposal only. No schema is created, no migration written, no Phase 1 work started.
