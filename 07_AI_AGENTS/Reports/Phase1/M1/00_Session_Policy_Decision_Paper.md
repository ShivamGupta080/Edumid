# EDUMID — SESSION POLICY DECISION PAPER (D-014)

> Prepared for owner review · 21 Nov 2026 · **Status: UNDER REVIEW — NOT APPROVED.**
> Reference: PRS §13.5 (Session policy, final), C61, C60, ADR-003.
> **Do not finalize session values or implement the final session policy without owner approval.**
> The identity/authentication architecture (M1) must treat every value below as **configurable** so the
> policy can be finalized when the owner approves — no hard-coded session lifetimes.

> **D-014 RULED (owner, 03 Dec 2026)** — final values (see `PreM1_Review/02_D014_Session_Policy_Review.md` §5):
> Main Vendor/Vendor Admin refresh **90 d**; strict single session (**Super Admin may opt into multi**);
> public/field (Parent/Student/Sub Vendor) idle **14 d**, absolute **90 d**; Field Executive idle **14 d**;
> **school-side idle NONE (C62)**; access token 15 min / school-side 365 d refresh (C61) unchanged.
> The proposed rows below are superseded by this ruling where they differ; the values are now final and
> M1-T04/T08 read them from configuration.

## 1. What the PRS already sets (Confirmed — C61)

| Setting | Confirmed value |
| --- | --- |
| Access token | **15 minutes**, refreshed in the background (C61) |
| Refresh token | Rotating and stored securely |
| Persistent login | **365 days for Principal, Teacher and School Staff only** (C61) |
| MFA | Mandatory: Super Admin, Main Vendor, Vendor Admin. Optional: Sub Vendor, vendor staff. Available: Principals (C60) |
| Revocation | Logout, password change, account disabled, role change, suspension or security incident revokes the refresh token and rechecks authorisation on every request |
| OTP | Expires, single use, retry and resend limits |

**Not set yet (D-014):** Parent, Student, Main Vendor and Sub Vendor session values — "no decision has set them yet; the developer proposes values and the owner approves them" (§13.5).

## 2. Decision points (all UNDER REVIEW — proposed values, NOT approved)

| # | Aspect | Confirmed / proposed value | Rationale | Status |
| --- | --- | --- | --- | --- |
| 1 | Access-token lifetime | **15 min** (all roles) | Confirmed by C61 for all roles; background refresh. | Confirmed |
| 2 | Refresh-token lifetime & rotation | **Rotation on every refresh**; Parent/Student/Sub Vendor: 30 days; Main Vendor: 365 days | School users 365 d (confirmed); Main Vendor is a business owner, lower churn; Parent/Student are consumer roles — shorter is safer for the public surface. | Proposed |
| 3 | Idle session timeout | **None for school-side roles (C62)** — inactivity alone never logs out Principal/Teacher/Staff; **14 d for public/field roles** (Parent/Student/Sub Vendor/Field Executive) | School-side: C62 mandates no inactivity logout. Public/field: 14 d idle expiry is a common safe default for a field-collection workforce. | Proposed (school-side per C62, public/field 14 d) |
| 4 | Absolute session lifetime | **365 days** (Principal/Teacher/Staff, confirmed); **90 days** (Parent/Student/Sub Vendor); **365 days** (Main Vendor) | Absolute cap prevents an unexpired session persisting forever. | Proposed (school roles confirmed) |
| 5 | Session revocation | Logout, password change, account disabled, role change, suspension, security incident → **revoke refresh token + recheck authorisation every request** | Confirmed by C61. Apply to all roles. | Confirmed |
| 6 | Concurrent sessions | **Single active session per user** (new login revokes the previous refresh token); Super Admin may opt into multiple | Field/consumer roles are single-device; limiting concurrency reduces abuse surface. | Proposed |
| 7 | Logout & device-loss handling | Server-side logout **revokes the refresh token immediately**; device loss → **revoke all sessions for the account** (self-service "sign out everywhere" + mandatory on MFA change); biometric toggle persists on device only | Device loss must not leave a live session. | Proposed |

## 3. Session-value proposal (for owner decision — values to confirm)

| Role | Access | Refresh lifetime | Idle timeout | Absolute lifetime | Concurrent |
| --- | --- | --- | --- | --- | --- |
| Principal / Teacher / School Staff | 15 min | 365 d (confirmed) | **None (C62)** | 365 d (confirmed) | 1 (default) |
| Parent / Student | 15 min | 30 d | 14 d | 90 d | 1 |
| Main Vendor / Vendor Admin | 15 min | 365 d | 14 d | 365 d | 1 |
| Sub Vendor | 15 min | 30 d | 14 d | 90 d | 1 |
| Super Admin / Admin staff | 15 min | 30 d | 14 d | 90 d | 1 (Super Admin opt-in multi) |
| Production / Design / Accountant | 15 min | 30 d | 14 d | 90 d | 1 |
| Field Photographer / Data Collector / Sales | 15 min | 30 d | 14 d | 90 d | 1 |

## 4. Open questions for the owner

1. **Refresh lifetime for Main Vendor** — 365 d vs 90 d? (business owner churn argument).
2. **Concurrent sessions** — strict single-session for all, or allow Super Admin multi-session by default?
3. **Idle timeout** — 14 d, or shorter (7 d) for public/parent roles?
4. **Absolute lifetime for public roles** — 90 d, or shorter?

## 5. Verification
This paper restates PRS §13.5/C61/C60 and **proposes** values only where the PRS says the developer
proposes and the owner approves. Nothing here is approved. No requirement invented; no decision modified.
