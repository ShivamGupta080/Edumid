# EDUMID — PRE-M1 C59 SECURITY DECISION PAPER

> Independent review · 22 Nov 2026 · **Status: UNDER REVIEW — NOT APPROVED.** C59 is NOT marked approved here.
> Source: PRS C59 (final approved rule), §5.6, §2.3, §20.1, C42/C60/C61/C66, BR-012/014.

## 1. C59 exact rule (verbatim)
> "HTTPS/TLS for all traffic. Encryption at rest for sensitive database fields and stored files. Strong
> password hashing, never reversible encryption. Secure token generation, storage, expiry and revocation.
> Keys and secrets kept apart from source code and database records. **Backend-enforced role permissions and
> vendor/school isolation.** Audit logging for sensitive operations. Security testing before launch and
> periodically after."

## 2. The question
How to implement **"backend-enforced role permissions and vendor/school isolation"** — pure PostgreSQL RLS,
pure application-layer enforcement, or defence-in-depth (both)?

## 3. Approach comparison

| Dimension | PostgreSQL RLS only | Application-layer only | **Defence-in-depth (RLS + app-layer)** |
| --- | --- | --- | --- |
| **C59 compliance** | Partially — RLS is DB-level; C59 says "backend-enforced", which the PRS consistently means the application/service layer (§2.3 "every query and mutation is scoped to the authenticated identity") | Fully — app-layer is the C59-mandated enforcement point | Fully — app-layer is the primary C59 mechanism; RLS is the second line |
| **Advantages** | Last-resort barrier if an app bug leaks a query; impossible to bypass with a direct DB write; uniform per-table policy | Expresses **assignment-scope** rules RLS cannot (teacher→assigned classes, PM→assigned vendors, Sub Vendor→own clients only — BR-009/010/046); carries role+tenant from the verified token; auditable | Both: assignment-scope via app, row-barrier via RLS |
| **Limitations** | **Cannot express assignment-scope** rules (they need join/relationship logic); policy is static per-table; needs a `SET app.current_tenant` context that can be spoofed if a DB session is leaked; connection-pool session leakage risk | A bug in one handler can forget a scope filter → must be covered by negative cross-tenant tests | More code; two places to keep consistent; RLS rules must be tested independently |
| **Tenant-isolation failure scenario** | If the RLS context variable is unset/defaulted (pool reset), rows leak; RLS alone cannot tell "teacher's assigned classes" | If a handler omits the scope filter, cross-tenant rows can return → caught only by negative tests | Failure in one layer is caught by the other (app omission still blocked by RLS; RLS gap still blocked by app) |
| **Connection-pooling implication** | Every pooled connection must carry the tenant context; a reused connection from another tenant leaks rows if the context is not re-set per request — the classic RLS pitfall | None beyond normal pooling | Same RLS pooling risk, mitigated by mandatory context re-set per request + connection pooler (PgBouncer) config |
| **Test requirements** | RLS policy tests: tenant A cannot read tenant B via direct SQL; context-reset-on-reconnect test | Negative cross-tenant suite per endpoint (F6) | **Both** — RLS direct-SQL tests **plus** endpoint-level negative suite |
| **Operational risk** | Misconfigured policy silently breaks reads; harder to debug; per-table policy drift | Over-reliance on developer discipline for every handler | More surface to test; but failure modes are safer (one layer still holds) |

## 4. Recommendation (proposed — NOT approved)
**Defence-in-depth**, with the **application layer as the C59-mandated primary enforcement point** and
**PostgreSQL RLS as the second line** for tenant-owned (owner_vendor_id) and school-owned (client_id)
tables. Rationale: C59 requires "backend-enforced", and assignment-scope rules (BR-009/010/046) cannot be
expressed in RLS; RLS still protects against an app-layer scope bug and against direct DB access.
This **does not mark C59 approved** — the approach is proposed; owner authorization is required to confirm it.

## 5. Open items (not decisions)
- PgBouncer/session-pool context re-set per request (RLS pitfall) — confirm pooler choice with the DB design.
- RLS policy per table enumerated before build (tenant-owned vs school-owned vs global reference tables).
- Whether RLS applies to the audit_events append-only table (recommended: yes, with restricted read).

## 6. Non-finality
Decision paper only. No C59 approval, no code, no policy applied. Owner authorization required.

## 7. Owner ruling — C59 RULED (03 Dec 2026)

**Defence-in-depth confirmed**: application-layer scoping as the C59-mandated PRIMARY enforcement point,
with PostgreSQL RLS as the SECOND line for tenant-owned (`owner_vendor_id`) and school-owned (`client_id`)
tables. Open items (§5) — PgBouncer/session-pool context re-set per request, RLS policy enumeration
per table, and whether RLS applies to `audit_events` — remain to be confirmed in the DB design, not waived.
