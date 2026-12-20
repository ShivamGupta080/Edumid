-- 0078_photo_upload_teacher_staff.sql
--
-- OWNER RULING (2026-12-20) — photo upload is NOT a review-gated vendor lane
-- any more, and it is a SCHOOL-WIDE action:
--   "jab teacher photo upload karega to wo usko turant dikhegi, koi review gate
--    nahi; agar principal se photo allowed hai to parent upload karega to wo
--    bhi turant dikhegi; same photo kahi se bhi upload ho across the tenant
--    visible hogi".
--
-- 0077 granted `student.photo.upload` to the authority roles + the self-service
-- pair (student/parent) but NOT to `teacher` / `staff`, so a teacher's upload
-- died at PermissionsGuard with 403 FORBIDDEN even though the prototype's
-- student popup offers the photo action to a teacher.
--
-- Grant the key to the two remaining SCHOOL-side roles. Scope is unchanged and
-- still enforced in SchoolDataService.uploadOwnStudentPhoto:
--   * teacher → own assigned class only (user_classes; another class → 403
--     CLASS_SCOPE), staff → school-wide (same audience as send-for-printing).
--   * the client claim keeps every write inside the caller's own campus.
-- Vendor / driver / platform roles are deliberately NOT granted.
-- Idempotent: ON CONFLICT DO NOTHING on the (role_id, permission_id) PK.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p ON p.key = 'student.photo.upload'
 WHERE r.key IN ('teacher', 'staff')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- photo_jobs.meta — the in-process PhotoProcessingWorker records HOW a photo
-- was processed here (`{bg_removed, note}`); `GET /school/students/:id/photo-jobs`
-- reads it back so the app can show "background removed" vs "BG removal
-- unavailable". The table shipped without it, so the worker's success/failure
-- UPDATE raised `column "meta" of relation "photo_jobs" does not exist` and
-- every job was requeued until it exhausted its attempts.
-- Additive + idempotent (CREATE TABLE is unchanged).
ALTER TABLE photo_jobs ADD COLUMN IF NOT EXISTS meta jsonb;

-- The worker claims the oldest queued row every 2s: keep that lookup cheap.
CREATE INDEX IF NOT EXISTS idx_photo_jobs_status_created
  ON photo_jobs (status, created_at);
