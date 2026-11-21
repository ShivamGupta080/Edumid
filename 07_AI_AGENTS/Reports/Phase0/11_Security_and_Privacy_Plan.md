# EDUMID — SECURITY & PRIVACY PLAN

> Phase 0 deliverable · 21 Nov 2026 · Source: PRS §5.6 (security baseline), §3.9 (C58–C66), §2.3 (design principles), C42, C59–C61, BR-014.

## Hard rules (non-negotiable, from AGENTS.md + PRS)
1. **No real student photos, Aadhaar data, parent phone numbers, financial credentials, production passwords or real school datasets in the agent knowledge base.** Use synthetic/test data during development.
2. Server-side authorization on every endpoint. Hiding buttons is never enough.
3. Never trust client-supplied school, vendor, client IDs or headers — resolve role and tenant on the server.
4. Vendor / Sub Vendor / school / project isolation validated server-side on every request.
5. Every sensitive action audited.

## 1. Authentication
- Two-stage vendor sign-up: OTP (mobile) + email verification both required before activation (BR-021).
- Backend resolves role — never a client role selector (PRS §13.4).
- Access tokens: **15 minutes**, background refresh; refresh tokens rotating, stored securely (C61).
- Persistent login: **365 days for Principal, Teacher, School Staff only** (C61). Other roles: developer proposes values, owner approves (PRS §13.5).
- Revocation on logout, password change, account disabled, role change, suspension, security incident (BR-029).
- OTP: expires, single-use, retry + resend limits (BR-030).
- Forgot-password with OTP end-to-end for vendor staff, vendors, Principals (PRS §13.5).
- **Demo accounts / token-less sessions removed from production** (PRS §13.5, gap #3).

## 2. MFA (C60)
- **Mandatory:** Super Admin, Main Vendor, Vendor Admin.
- Optional/configurable: Sub Vendor, vendor staff. Available: Principals, school administrators.
- Methods: authenticator app + email OTP; SMS OTP may be added.
- Recovery codes or authorized recovery required.
- Enrolment, changes, failed attempts, recovery audited. Trusted devices with expiry + revocation.

## 3. RBAC and tenant isolation
- Role builder: Admin cannot grant beyond its own permissions (BR-012); no self-promotion to Super Admin (BR-013).
- Permission matrix = PRS §9 (32 actions). "Not granted" actions are never added.
- Access & device matrix (C73): field photographers/data collectors mobile only; designers/pre-press/accountants web only; production operators web or tablet; Sales Person + Vendor Admin mobile & web; Admin/Super Admin **cannot** use the mobile app (BR-011).
- Isolation: Sub Vendor never sees parent's direct clients or siblings (BR-004); Main Vendor views Sub Vendor data view-only (BR-005); Production Manager sees only assigned vendors (BR-009/010); unassigned Teacher sees empty roster (BR-046).
- Negative tests with cross-tenant IDs must return empty lists, never another tenant's rows (PRS §5.6).

## 4. API security
- Bearer access token; role + tenant from verified token and server relationships, never from headers (PRS §20.1).
- Idempotency-Key header on imports, order creation, photo upload, reprint creation, payments, status transitions (PRS §20.1).
- Errors: JSON code/message/field errors/request ID; no DB details exposed (PRS §20.1).
- Pre-signed upload URLs; downloads via short-lived signed URLs, each audited (PRS §20.1).
- Rate limiting on public endpoints (QR verification endpoint, login, OTP).

## 5. Encryption and key management (C59)
- HTTPS/TLS everywhere. Encryption at rest for sensitive DB fields and stored files.
- Strong password hashing (never reversible). Secure token generation/storage/expiry/revocation.
- Keys and secrets kept apart from source code and DB records (never in repo — `.gitignore`).
- Aadhaar + sensitive fields stored securely, shown only where Form Settings/C28 allow.

## 6. Sensitive data handling (student photos, Aadhaar, parent phones, financial)
- Originals never overwritten/deleted during processing; processed output 1:1 square (C3, C33).
- Photo review decisions stored with actor + time (BR-065).
- Soft delete erases photo + derivatives + thumbnails + AI outputs + caches; never returns via restore/sync (C40).
- Teacher/Staff DTO projections strip national ID, income, fee balance, vendor margins (C28, BR-049).
- Private file storage (S3/Spaces) default-private with signed URLs (PRS §2.4).
- Backups encrypted, off-site, restricted access, audited (C58).

## 7. Audit logging
- Append-only audit_events: actor, role, action, entity, before, after, reason, IP (PRS §17 data model).
- Audited actions: all sensitive actions, deletions, permissions, assignments, payments, invoices, proofs, QC, dispatch, suspensions, settings.

## 8. Mobile security
- Rooted-device detection at login + during operation; block login + protected features (C42).
- Offline: encrypted local storage; unique IDs prevent duplicates; conflicts flagged, never silently overwritten; local data securely removed after server confirmation (C43, C68).
- Biometric toggle persists on device; token/role decides home route (PRS §15.1).

## 9. Data deletion, retention, suspension (C62–C66)
- Suspension (temporary, restorable) vs deactivation (Super Admin only, data preserved) are separate flows.
- School suspension blocks login immediately, liftable without full reactivation (C65).
- Retention schedules (C33, C40, C64) — **pending legal advice** (PRS §6).
- Financial/legally required audit records kept as law requires.

## 10. Security testing gates
- Security audit before launch + periodically after (C59).
- Acceptance: no SQL injection or XSS (PRS §8.1).
- Test types: cross-tenant negative tests, permission tests, injection tests, session/MFA tests, rooted-device tests, QR-token enumeration tests, file-upload safety tests.

## 11. Open security items (PRS §6)
- Retention schedules → legal advice (C33, C40, C64).
- Backup feasibility/cost (C58) → developer proposes.
- Payment gateway keys/WhatsApp credentials → SHRI ENTERPRISES (PRS §24).
- No security item is guessed — each is flagged to its owner.
