# Teacher app — API contract (backend, live)

Base: `/api/v1` · Auth: `Authorization: Bearer <teacher access token>`
Role: `teacher` (`roles.key = 'teacher'`, login `teacher@demo.edumid` / `EdumidDemo@123`).
Scope: every route is client-scoped to the caller's own school; class-scoped
routes additionally check `user_classes` — a teacher sees ONLY assigned classes
(C24 · BR-046). Owner/Super Principal see all campuses; teacher never does.

Status column: **LIVE** = built, tested, curl-proven on demo data ·
**EXISTS** = already built before this task · **HONEST 501** = no backing table.

| # | Screen (prototype `teacher_app_hermes.html`) | Endpoint | Status |
|---|---|---|---|
| 1 | A. Dashboard (`data-screen="home"`) | `GET /teacher/home` | LIVE |
| 2 | C. Classes (`data-screen="classes"`) | `GET /teacher/classes` | EXISTS |
| 3 | F. Attendance (`data-screen="attendance"`) | `POST /teacher/attendance` | LIVE |
| 4 | — (no marks screen in the prototype) | `POST /teacher/marks` | HONEST 501 |
| 5 | Notices (prototype shows them inside `notifications`) | `GET /teacher/notices` | LIVE |
| 6 | Roster for attendance/marks context | `GET /teacher/wards` | LIVE |

## 1. `GET /teacher/home`

```json
{
  "data": {
    "teacher": { "id": "...", "fullName": "Priya Nair", "email": "...", "phone": "...",
                 "status": "active", "role": "teacher", "clientId": "...",
                 "createdAt": "...", "designation": "...", "employeeId": "..." },
    "dayProgress": { "done": 1, "total": 2, "pct": 50, "attendancePending": 1 },
    "stats": {
      "todayClasses": 0, "assignedStudents": 2, "attendancePending": 1,
      "unverified": 2, "missingPhotos": 2, "correctionRequests": 0,
      "proofsPending": 0, "projectDeadlineDays": null
    },
    "classes": [ /* same rows as GET /teacher/classes */ ],
    "timetableToday": [ { "id": "...", "period": 2, "startTime": "10:00:00",
                          "endTime": "10:45:00", "subject": "Maths", "room": "R-4",
                          "classId": "...", "className": "Class 10-A" } ],
    "notifications": [ /* top 3 of GET /teacher/notifications */ ]
  },
  "meta": { "available": true, "unread": 0, "timetableAvailable": false,
            "timetableReason": "no-timetable-rows", "deadlineAvailable": false,
            "deadlineReason": "no-deadline-table" }
}
```

- `projectDeadlineDays` is always `null` — there is no deadline table. Render `—`.
- `designation` / `employeeId` on the `teacher` block (and on `GET /school/overview`)
  are read from the caller's `users.profile` — keys `designation` and `memberId`
  (Employee ID), the same keys `createRoleUser`/`roleUsers` store — added by
  migration 0053. Honest `null` when the school has not set them; never hardcoded.
- `timetableToday` is `[]` while `class_timetable` has no rows for the teacher;
  `meta.timetableReason` says why (`no-timetable-rows` / `no-classes-today`).
  `day_of_week` is read as ISO (1 = Mon … 7 = Sun).
- `dayProgress.done/total` = assigned classes with today's attendance marked.

## 2. `GET /teacher/classes` (existing)

```json
{ "data": [ { "id": "...", "name": "Class 10-A", "projectId": "...",
              "classScope": "FULL", "createdAt": "...", "total": 1,
              "photos": "0/1", "verification": "0/1", "proof": "draft",
              "attendance": "Pending", "classTeacher": "Priya Nair",
              "subjectTeacher": null } ] }
```
`photos` / `verification` are `Complete` or `n/m` or `—`; `attendance` is
`Completed` | `Pending`; `proof` is the latest proof status or `—`.

## 3. `POST /teacher/attendance`  (prototype "Submit")

Both payload shapes are accepted:

```json
{ "class_id": "<uuid>", "date": "2026-12-22", "period": null,
  "attendance": { "<student_id>": "P", "<student_id>": "Lt" } }
```
```json
{ "class_id": "<uuid>", "att_date": "2026-12-22", "period": null,
  "marks": [ { "student_id": "<uuid>", "status": "present" } ] }
```
Status codes accepted: `P|present|on|1` → `present`, `A|absent|off|0` →
`absent`, `Lt|late` → `late`.

200:
```json
{ "data": { "class_id": "...", "att_date": "2026-12-22", "period": null,
            "marked_by": "<teacher user id>", "marked": 1,
            "records": [ { "id": "<attendance id>", "student_id": "...", "status": "present" } ] },
  "meta": { "source": "teacher.attendance", "statuses": ["present", "absent", "late"] } }
```
Errors: `400 VALIDATION` (missing class_id / date not `YYYY-MM-DD` / empty map) ·
`400 INVALID_ATTENDANCE_STATUS` · `400 ATTENDANCE_STATUS_UNSUPPORTED` (the
prototype's **Leave** — the schema only stores present|absent|late, so it is
refused, never relabelled) · `403 CLASS_NOT_ASSIGNED` (C16) ·
`404 CLASS_NOT_FOUND` (other school). Idempotent per student+date+period.

## 4. `POST /teacher/marks`  → 501 (honest)

```json
{ "code": "MARKS_NOT_CONFIGURED",
  "message": "Marks entry has no backing table in the EdumID schema yet; nothing was written. Add an exam_marks migration (owner approval) to enable this endpoint." }
```
There is no marks/exam/result table in the schema and no marks screen in the
teacher prototype. The app must show an honest "not configured" state, not a
save button that appears to work.

## 5. `GET /teacher/notices`

```json
{ "data": [ { "id": "...", "title": "Annual Sports Day — 24 January",
              "body": "...", "createdBy": "<user id>", "createdAt": "...",
              "readAt": null, "targetScope": "full_school", "targetIds": [] } ],
  "meta": { "available": true, "scope": "full-school-and-own-classes" } }
```
Returns `full_school` broadcasts + `class` notices whose `target_ids` include
one of the teacher's assigned classes. A notice targeted at another class is
never returned. Read-only for the teacher (no mark-as-read write path).

## 6. `GET /teacher/wards`

```json
{ "data": [ { "id": "...", "name": "Aarav Sharma", "fullName": "Aarav Sharma",
              "admissionNo": "DEMOADM001", "adm": "DEMOADM001", "rollNo": null,
              "roll": null, "status": "active", "classId": "...",
              "className": "Class 10-A", "cls": "Class 10-A", "dob": null,
              "gender": null, "bloodGroup": null, "guardian": null,
              "address": null, "parentMobile": null, "photo": "Pending",
              "verifiedAt": null, "dataStatus": "Pending" } ],
  "meta": { "available": true, "source": "assigned-classes", "aliasOf": "/teacher/students" } }
```
Same class-scoped roster as `GET /teacher/students` (kept for the teacher app's
name). Absent profile fields are honest `null` → render `—`.

## Not this task (already live, unchanged)
`/teacher/profile`, `/teacher/students`, `/teacher/students/:id/verify`,
`/teacher/students/:id/card-events`, `/teacher/subjects`, `/teacher/timetable`,
`/teacher/verify-queue`, `/teacher/proof-queue`, `/teacher/proofs/:id`,
`/teacher/proofs/:id/review`, `/teacher/reprint-queue`, `/teacher/corrections`,
`/teacher/reports`, `/teacher/notifications`, `/teacher/tickets`,
`/teacher/deadlines`, `/teacher/social-cards`,
plus the attendance module: `POST /attendance/bulk`, `GET /attendance/summary`,
`GET /attendance/roster/:classId`, `GET /attendance/records`,
`PATCH /attendance/:id/override`.

## Known pre-existing defect (reported, not fixed here)
`POST /school/notices` answers **500** on the local demo DB because the live
`notices` table has no `attachments` / `push_enabled` / `voice_call_enabled`
columns while the service INSERTs them. Not a teacher-app blocker (the teacher
only reads notices) — needs its own fix/migration.
