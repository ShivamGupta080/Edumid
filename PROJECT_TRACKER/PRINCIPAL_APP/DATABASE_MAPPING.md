# Principal App — Database Mapping
DB: portable PostgreSQL 16, cluster `data`, port 5433, db `edumid` (`.env DATABASE_URL`).
Migrations: `04_DATABASE/migrations/*.sql`, applied via portable `psql -f` (NOT node-pg-migrate).
Migration 0027 (class soft-delete/restore) APPLIED.

## Entities the Principal app touches
| Table | Used by (screen/API) | Notes |
|---|---|---|
| users | auth, teachers/staff/newmember | argon2 password_hash; NO profile/photo col |
| user_roles -> roles | role resolution | roles.key: school_admin=Principal, teacher, staff |
| classes | classes/addclass | + is_deleted, deleted_at/by, restored_at/by (0027) |
| students | data/student/roster/newstudent | class_id FK->classes; soft-delete; never hard-deleted |
| student-class assignments | addclass/assign | active count drives class-deletion guard |
| proofs | proofs | locked proofs preserved on class delete |
| print_orders | orders | demo DB EMPTY -> sample fallback |
| quotes / shipments / invoices / reprint_requests | quotes/delivery/invoices/reprints | demo DB EMPTY |
| form_settings | formset | settings JSONB + updatedAt |
| notices / complaints | notices/complaints | |
| audit_events | class.deleted / class.restored | audit trail |
| transport_drivers / driver_locations | transport/live-tracking | migration 0026 |
| public_catalog | products/product | seeded catalog |

## Conventions
- pg numeric cols return strings ('1500.00') -> cast via String(x).
- Tenant isolation: school reads filter by req.user.client (empty-not-leak).
- Soft-delete preferred; class delete guarded by 0-active-students (409 CLASS_HAS_STUDENTS).
Status: IMPLEMENTED (schema exists + migrated); VERIFY per-feature as work proceeds.
