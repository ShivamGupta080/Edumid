# EDUMID — SECURITY & PRIVACY REQUIREMENTS (PLACEHOLDER)

> STATUS: EMPTY — to be filled by EDUMID-SECURITY, reviewed by owner.

Must cover: authentication, authorization/RBAC, tenant/vendor/school data isolation,
audit logging, session security, secure storage, file-upload safety, data deletion/retention,
mobile security, vulnerability management, and privacy handling of student/parent data.

## Hard rules (from approved decisions)
- Real student photos, Aadhaar data, parent phone numbers, financial credentials,
  production passwords and real school datasets must NEVER enter the agent knowledge base.
- Use synthetic/test data during development.
- All permissions enforced server-side, not only in the UI.
- Every vendor / Sub Vendor / school / project scope validated server-side.
