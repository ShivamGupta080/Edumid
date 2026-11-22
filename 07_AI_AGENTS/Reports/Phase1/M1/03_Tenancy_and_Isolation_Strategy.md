# EDUMID — M1 TENANCY & ISOLATION STRATEGY

> M1 implementation specification · 21 Nov 2026 · **Planning only — no code.**
> Source: PRS §2.2 (hierarchy), §2.3 (design principles), §5.6 (security baseline), §9, §20.1, C53/C59, BR-004/005/014.

## 1. Tenant model (from PRS §2.2 / C53)
- **Client = the school/tenant** with an owner_vendor_id (owner) and servicing_vendor_id (service).
- Vendor hierarchy: Main Vendor → Sub Vendors; Sub Vendor single-user at launch (C54).
- Scope chain: platform → vendor → client (school) → project → class → student.

## 2. Isolation layers (defence in depth)
| Layer | Mechanism | Source |
| --- | --- | --- |
| DB | Row-level security (RLS) on tenant-owned (owner_vendor_id) and school-owned (client_id) tables | C59, §5.6 |
| Application | Server-side scope enforcement on every handler; role + tenant from verified token, never headers | §20.1, BR-014 |
| Query | Every query filters by the caller's vendor/client/project/assignment scope | §2.3 |
| API | Unauthorised collections return an empty list, never another tenant's rows | §20.1 |
| UI | Hidden controls are never a substitute for server-side checks | AGENTS.md |

## 3. Scope rules (approved)
- Sub Vendor sees **only** its own clients/projects; never parent's direct clients or siblings (BR-004).
- Main Vendor sees its Sub Vendors' data **view-only** (BR-005).
- Production Manager sees **only assigned vendors** (BR-009/010).
- Unassigned Teacher sees an empty roster; assigned sees mapped classes only (BR-046).
- Admin cannot exceed its own permissions (BR-012); no self-promotion to Super Admin (BR-013).
- School suspension blocks login immediately; liftable without full reactivation (C65).

## 4. Server-side enforcement checklist (every protected endpoint)
1. Authenticate (Bearer token) → resolve user + role + tenant from verified token.
2. Authorise (permission key) → deny before touching data.
3. Scope (vendor/client/project/assignment) → filter query, never trust the client.
4. Cross-tenant ID → return empty, not another tenant's row.
5. Audit if sensitive.

## 5. Negative-test requirements (see doc 07)
- Foreign tenant client/project/student IDs return no data.
- Sub Vendor never sees parent/sibling data.
- Cross-role endpoint access denied (Staff cannot call Teacher roster, etc.).
- Unassigned Teacher roster empty.

## 6. Non-finality
Isolation strategy proposal. RLS vs application-layer scoping approach is confirmed against C59 before
build. No code is written by this document.
