# EDUMID — M1 IDENTITY & AUTHENTICATION ARCHITECTURE

> M1 implementation specification · 21 Nov 2026 · **Planning only — no code.**
> Source: PRS §13 (identity/sign-up/sessions), §5.1, §20.1, C2/C41/C60/C61, ADR-003 (session policy UNDER REVIEW).

## 1. Principles
- **Backend resolves the role** — never a client-supplied role selector (PRS §13.4).
- Bearer access token; role + tenant read from the verified token and server relationships (PRS §20.1).
- Every value below that touches the session policy is **configurable** — the policy is finalized only after owner approval of D-014 (ADR-003).

## 2. Sign-up paths (confirmed)
| Path | Flow | Source |
| --- | --- | --- |
| Vendor applicant | Two-stage: OTP (mobile) + email verification, then approval; pending has no access | §13.1–13.2, C2/C41 |
| School Admin | School Admin sign-up; pending client under the Default Vendor | §13.2 |
| Staff (Main Vendor / Super Admin) | Created by role holders | §14.13, C54 |
| Principal/Teacher/Staff | Created by school admin or import | §13.4 |
| Public/registered | Public order or ecommerce registration | §16 |

## 3. Login and credentials (confirmed)
- **OTP + email verification both required** before activation (BR-021).
- OTP: expires, single-use, retry + resend limits (BR-030).
- Forgot-password with OTP end-to-end for vendor staff, vendors, Principals/company admins.
- Demo/token-less sessions removed from production (PRS §13.5).
- Password hashing: strong, non-reversible (never stored plaintext).

## 4. Token and session model (CONFIGURABLE — policy pending D-014)
- Access token: **15 min**, background refresh (C61).
- Refresh token: rotating, stored securely (hashed at rest).
- Revocation on: logout, password change, account disabled, role change, suspension, security incident.
- Persistent login: **365 days for Principal, Teacher, School Staff only** (C61).
- Parent/Student/Main/Sub Vendor values → see `00_Session_Policy_Decision_Paper.md` (UNDER REVIEW).
- **Nothing hard-coded**; the architecture reads the policy from configuration.

## 5. MFA (C60)
- Mandatory: Super Admin, Main Vendor, Vendor Admin. Optional: Sub Vendor, vendor staff. Available: Principals.
- Methods: authenticator app + email OTP (SMS OTP may be added).
- Enrolment, changes, failed attempts, recovery audited; trusted devices with expiry + revocation.

## 6. API contract (auth)
| Endpoint | Purpose | Notes |
| --- | --- | --- |
| POST /api/v1/auth/signup/vendor | Vendor applicant sign-up | Two-stage; OTP |
| POST /api/v1/auth/verify-otp | Verify mobile OTP | Single-use, expiry |
| POST /api/v1/auth/verify-email | Verify email | Required for activation |
| POST /api/v1/auth/login | Login, issue access + refresh | Role from server |
| POST /api/v1/auth/refresh | Rotate refresh token | Returns new pair |
| POST /api/v1/auth/logout | Revoke refresh token | Immediate |
| POST /api/v1/auth/mfa/enroll | Enrol MFA | Mandatory roles enforced |
| POST /api/v1/auth/mfa/verify | Verify MFA challenge | |
| POST /api/v1/auth/password/forgot | Forgot-password OTP | End-to-end for listed roles |

## 7. Non-finality
Architecture proposal. Session-policy-dependent values are configurable and finalized after D-014.
No code is written by this document.
