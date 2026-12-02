# Principal App — Permission Matrix
Principal = roles.key `school_admin`, client-scoped (JWT carries client = user.client_id).
Guards on every backend route: AuthGuard -> PermissionsGuard -> ScopeGuard -> AbacGuard.

| Capability | Principal (school_admin) | Backend enforcement | Status |
|---|---|---|---|
| Read school overview/students/teachers/staff | Yes | @RequireScope('client') | TESTED |
| Class create/edit/soft-delete/restore | Yes (0-active-student rule) | scope client + business rule | TESTED |
| Student create/edit | Yes | @RequireScope('client') | TESTED |
| Commerce read (orders/quotes/invoices/shipments) | Yes (client-scoped) | CommerceModule resolveClient | TESTED |
| Cross-campus / other-school data | NO | empty-not-leak by req.user.client | TESTED |
| Vendor-scoped finance (/finance/expenses) | NO (403) | @RequireScope('vendor') | honest 403 |
| Attendance override | Yes | client-scoped | IMPLEMENTED |
| Student hard-delete | NO (soft only, existing policy) | unchanged | NOT_APPLICABLE |

Status: IMPLEMENTED. Every new endpoint must add guards + scope + empty-not-leak.