# EDUMID — USER ROLES & PERMISSIONS MATRIX (PLACEHOLDER)

> STATUS: ROLE LIST POPULATED — per-action permission matrix to be filled.

## Roles
| Role | Scope | Notes |
|---|---|---|
| Primary Owner | Platform-wide | Appoints/removes Super Admins |
| Super Admin | Platform-wide | Administration, overrides |
| Main Vendor | Authorized hierarchy | Vendor/project/school management |
| Sub Vendor | Own assigned scope | Own schools/projects/data only |
| Principal | Own school | School-wide management, approvals |
| Class Teacher | Assigned classes | Student mgmt, verification, attendance |
| Subject Teacher | Assigned subjects/classes | Subject attendance + workflows |
| School Staff | Custom permissions | Assigned functions |
| Field Executive | Assigned projects | Data + photo collection |
| Field Photographer | Assigned work | Photo + data collection |
| Designer/Pre-Press | Assigned production work | Design + pre-press |
| Production Manager | Assigned vendor/project scope | Production management |
| Machine Operator | Assigned production tasks | Production execution |
| Accountant | Authorized finance scope | Billing, accounting |
| Parent | Linked child records | Child data, attendance, bus |
| Student | Own permitted data | Student-facing functions |
| Client/Ecommerce Customer | Own order | Order status, payment |

## Per-action permission structure (fill for every role × action)
Actions: `view`, `create`, `edit`, `delete`, `soft_delete`, `approve`, `verify`, `lock`,
`export`, `print`, `assign`, `override`.

For each permission define:
- Who can perform it?
- On which record / school / project / vendor?
- Read-only?
- Approval required?
- Audited?
- What happens when the user's assignment is removed?

The Security agent must treat this file as mandatory for every API and UI workflow.
