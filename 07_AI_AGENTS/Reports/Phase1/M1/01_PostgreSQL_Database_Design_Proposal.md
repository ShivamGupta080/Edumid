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
- Row-level security (RLS) as the primary tenant-isolation mechanism (see doc 03).
- Point-in-time recovery (PITR) to meet RPO 15 min / RTO 4 h (C58 feasibility still open).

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
- Offline record IDs + sync status for mobile collection (C43, C68).

## 5. Design rules
- Every table: id (UUID), created_at, updated_at, created_by; removable business records: deleted_at.
- Tenant-owned tables: owner_vendor_id; school-owned tables: client_id. RLS uses these columns.
- Append-only where the PRS requires: audit_events, wallet_ledger, production_stage_events, import_batches history.
- Optimistic locking via a `version` field on orders, quotes, templates (PRS §20.1 Concurrency).
- Enforce `payments.gateway_event_id` unique (idempotent webhooks, C87).

## 6. Open items (not decisions)
- RLS approach finalization (row-level vs application-layer scoping) — confirm C59 before building.
- C58 backup feasibility (self-hosted vs managed; RPO/RTO) — developer study → owner.
- Performance benchmark profile (C21) — before measuring.

## 7. Non-finality
Design proposal only. No schema is created, no migration written, no Phase 1 work started.
