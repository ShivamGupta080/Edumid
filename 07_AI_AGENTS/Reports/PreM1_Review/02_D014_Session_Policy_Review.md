# EDUMID — PRE-M1 D-014 SESSION POLICY REVIEW

> Independent review · 22 Nov 2026 · **Status: UNDER REVIEW — NOT APPROVED. All values PROVISIONAL.**
> Source: PRS §13.5, C60, C61, C62, C65, C66, BR-027–029. **Nothing here is finalized.**

## 1. Already confirmed by the PRS (NOT open)
| Item | Confirmed value |
| --- | --- |
| Access token | 15 minutes, refreshed in the background (C61) |
| Persistent login | 365 days for **Principal, Teacher, School Staff only** (C61) |
| Inactivity | **Never logs out Principal/Teacher/Staff** (C62) — no idle timeout for school-side roles |
| MFA | Mandatory: Super Admin, Main Vendor, Vendor Admin; optional: Sub Vendor, vendor staff; available: Principal, school admins (C60) |
| Revocation | Logout, password change, account suspension, role change, security incident (C61); school suspension blocks login immediately (C65); user suspension revokes sessions at once (C66) |
| Refresh token | Rotating, stored securely (C61) |
| Super Admin sign-in | Email/OTP verification on EVERY sign-in + MFA (BR-027, C60) |

## 2. Role-wise comparison (PROPOSED — provisional)

| Role | Access token | Refresh lifetime | Idle timeout | Absolute lifetime | Concurrent | Revocation |
| --- | --- | --- | --- | --- | --- | --- |
| **Primary Owner / Super Admin** | 15 min (confirmed) | 30 d (proposed) | 14 d (proposed) | 90 d (proposed) | 1; Super Admin may opt into multi (proposed) | Logout, password change, role change, incident (confirmed); every sign-in email/OTP verify (BR-027) |
| **Main Vendor / Vendor Admin** | 15 min (confirmed) | 365 d (proposed) | 14 d (proposed) | 365 d (proposed) | 1 (proposed) | Logout, password change, suspension, role change, incident (confirmed); MFA mandatory (C60) |
| **Sub Vendor** | 15 min (confirmed) | 30 d (proposed) | 14 d (proposed) | 90 d (proposed) | 1 (proposed) | Same as confirmed set; MFA optional (C60) |
| **Principal** | 15 min (confirmed) | 365 d (confirmed, C61) | **None — never logs out on inactivity (C62)** | 365 d (confirmed, C61) | 1 (proposed) | Same confirmed set; Principal can suspend own Teachers/Staff, never another Principal (C66) |
| **Teacher / School Staff** | 15 min (confirmed) | 365 d (confirmed, C61) | **None (C62)** | 365 d (confirmed, C61) | 1 (proposed) | Same confirmed set; Teachers cannot suspend anyone (C66) |
| **Parent / Student** | 15 min (confirmed) | 30 d (proposed) | 14 d (proposed) | 90 d (proposed) | 1 (proposed) | Logout, password change, role change, incident; school suspension blocks login (C65) |
| **Field Executive** (vendor field staff / Sales Person) | 15 min (confirmed) | 30 d (proposed) | 7 d (proposed — field device churn) | 90 d (proposed) | 1 (proposed) | Same confirmed set; MFA optional (C60); rooted-device blocking applies (C42) |

## 3. Decision points for the owner (provisional values only)
1. **Main Vendor refresh lifetime** — 365 d (business-owner churn) vs 90 d (tighter).
2. **Concurrent sessions** — strict single-session for all vs Super Admin multi-session default.
3. **Idle timeout for public/field roles** — 7 d vs 14 d; school-side roles have NONE (C62, not open).
4. **Absolute lifetime for public/field roles** — 90 d vs shorter.
5. **Field Executive idle** — 7 d (field device) vs 14 d.

## 4. Verification
Restates C60/C61/C62/C65/C66/BR-027. All proposed values remain **provisional** — the final policy is
**not** set and is **not** implemented. M1-T04/T08 must read these from configuration (no hard-coding).

## 5. Owner ruling — D-014 RULED (03 Dec 2026)

- Main Vendor / Vendor Admin refresh lifetime: **90 days** (owner chose the tighter option over the proposed 365 d).
- Concurrent sessions: **strict single session for all roles; Super Admin may opt into multi-session** (per proposal).
- Public/field idle timeout (Parent/Student/Sub Vendor): **14 days**; absolute lifetime: **90 days**.
- Field Executive idle: **14 days** (per proposal).
- School-side roles: idle stays **NONE (C62)** — unchanged, not open.
- Access token 15 min / school-side 365-day refresh (C61) — confirmed baseline, unchanged.
- Values are now final for D-014; M1-T04/T08 read them from configuration (no hard-coding).
