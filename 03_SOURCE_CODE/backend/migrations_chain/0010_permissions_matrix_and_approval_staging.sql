-- EdumID PRS remediation — Two-stage vendor approval (C2/C41) + §9 permission
-- matrix seed (C73). Additive only: no existing table/column is dropped.
-- Stage 1: linked Main Vendor approves/rejects (vendor_review).
-- Stage 2: Super Admin assigns the final role (role_assignment -> completed).
-- Super Admin may override at any stage. No protected access before activation.

-- ─── Two-stage approval state machine (C2/C41) ───────────────────────────────
-- The vendor link is vendor_applications.linked_main_vendor_id (migration 0008):
-- the Main Vendor the applicant's Vendor Code (or Default Vendor, C52) linked
-- them to. This migration only adds the two-stage state-machine columns.
ALTER TABLE vendor_applications ADD COLUMN IF NOT EXISTS stage              VARCHAR(20) NOT NULL DEFAULT 'vendor_review'; -- vendor_review|role_assignment|completed
ALTER TABLE vendor_applications ADD COLUMN IF NOT EXISTS vendor_reviewed_by UUID REFERENCES users(id);
ALTER TABLE vendor_applications ADD COLUMN IF NOT EXISTS vendor_reviewed_at TIMESTAMPTZ;
ALTER TABLE vendor_applications ADD COLUMN IF NOT EXISTS assigned_by        UUID REFERENCES users(id);
ALTER TABLE vendor_applications ADD COLUMN IF NOT EXISTS assigned_at        TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_vendor_applications_vendor ON vendor_applications(linked_main_vendor_id, status);
CREATE INDEX IF NOT EXISTS idx_vendor_applications_stage  ON vendor_applications(stage);

-- ─── §9 Permission matrix seed (C73) — idempotent ────────────────────────────
-- Keys are canonical action identifiers checked server-side by PermissionsGuard
-- (never frontend-only). 'scope' mirrors the tenant grain the action operates on.

INSERT INTO permissions (key, scope) VALUES
  ('vendor_application.list',              'platform'),
  ('vendor_application.approve',           'platform'),   -- linked Main Vendor; Super Admin override
  ('vendor_application.assign_final_role', 'platform'),   -- Super Admin only
  ('vendor_application.reject',            'platform'),
  ('vendor_staff.create',                  'tenant'),     -- Main Vendor (own); Super Admin (internal)
  ('student.soft_delete',                  'client'),     -- Teacher (assigned), Principal (school), Vendor (own)
  ('student.permanent_delete',             'platform'),   -- Super Admin only
  ('student.edit',                         'client'),
  ('proof.approve',                        'client'),     -- Principal + delegates
  ('proof.review',                         'client'),     -- Teacher (own classes)
  ('quote.send',                           'tenant'),     -- Vendor / Sub Vendor
  ('quote.accept',                         'client'),     -- Authorised school rep
  ('order.confirm',                        'tenant'),
  ('order.release',                        'tenant'),     -- Vendor / authorised Vendor Admin
  ('print.queue_start',                    'vendor'),     -- Production Manager only
  ('production.stage_run',                 'vendor'),     -- Operators assigned to stage
  ('qc.record_failure',                    'vendor'),     -- PM / QC Inspector
  ('dispatch.mark_ready',                  'vendor'),     -- Authorised PM
  ('dispatch.record_courier',              'vendor'),     -- Authorised dispatch staff
  ('receipt.confirm',                      'client'),     -- Principal
  ('distribution.confirm',                 'client'),     -- Teacher (own classes)
  ('reprint.approve',                      'client'),     -- Principal
  ('refund.approve',                       'platform'),   -- Super Admin (any); Main Vendor (own, within limits)
  ('refund.submit',                        'tenant'),     -- Sub Vendor submits request
  ('complaint.close',                      'client'),     -- Principal (school); Super Admin (escalated)
  ('complaint.reopen',                     'client'),
  ('school.suspend',                       'platform'),   -- Super Admin
  ('school.deactivate',                    'platform'),   -- Super Admin
  ('school_user.suspend',                  'platform'),   -- Super Admin (any); Principal (Teachers/Staff own school)
  ('pm.assign',                            'tenant'),     -- Super Admin; authorised Main Vendor
  ('reprint_rates.set',                    'tenant'),     -- Super Admin (defaults); Main Vendor within limits
  ('billing.view',                         'tenant'),     -- Main Vendor (commercial); Super Admin
  ('financial_period.close',               'tenant'),
  ('payout.approve',                       'tenant'),     -- Super Admin; Main Vendor (own Sales Persons)
  ('platform.manage',                      'platform')    -- Super Admin platform operations
ON CONFLICT (key) DO NOTHING;

-- ─── role_permissions mapping (§9 "Who can do it" column) ────────────────────
-- Idempotent. super_admin gets every key (it also has a guard-level bypass;
-- seeding all keeps the matrix auditable). school_admin = Principal role in
-- this codebase (PRS "Principal" == roles.key 'school_admin').

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r CROSS JOIN permissions p
 WHERE (r.key = 'super_admin')
    OR (r.key = 'main_vendor' AND p.key IN (
          'vendor_application.list','vendor_application.approve','vendor_application.reject',
          'vendor_staff.create','student.soft_delete','quote.send','order.confirm',
          'order.release','refund.approve','pm.assign','reprint_rates.set','billing.view',
          'financial_period.close','payout.approve'))
    OR (r.key = 'vendor_admin' AND p.key IN (
          'student.soft_delete','quote.send','order.confirm','order.release',
          'refund.submit','billing.view'))
    OR (r.key = 'school_admin' AND p.key IN (
          'student.soft_delete','student.edit','proof.approve','proof.review',
          'receipt.confirm','distribution.confirm','reprint.approve','complaint.close',
          'complaint.reopen','school_user.suspend'))
    OR (r.key = 'teacher' AND p.key IN (
          'student.soft_delete','student.edit','proof.review','distribution.confirm',
          'complaint.reopen'))
    OR (r.key = 'production_manager' AND p.key IN (
          'print.queue_start','production.stage_run','qc.record_failure',
          'dispatch.mark_ready','dispatch.record_courier'))
    OR (r.key = 'staff' AND p.key IN (
          'production.stage_run','dispatch.record_courier'))
ON CONFLICT (role_id, permission_id) DO NOTHING;
