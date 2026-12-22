# Student app API — contract (GET /api/v1/student/*)

Owner verdict: the prototype UI is the target. Source of the screens:
`02_DESIGN/Mobile_Design/student_app_hermes.html`
(`screenStudent()` home, `screenAttendance()`, `screenBus()`, `screenIdcard()`,
`screenTimetable()`).

All routes are `@RequireScope('client')` and tenant-bounded to the token's own
campus. A `student` token always resolves to its OWN `students` row
(`students.id = users.id` OR `students.user_id = users.id`). A school-authority
token (Principal / Vice Principal / Super Principal / platform Admin, D-88) may
read one student of its own school with `?student_id=<uuid>`; any other role
with `?student_id` gets 403 `NOT_AUTHORISED`, a foreign id / garbage id gets 404
`STUDENT_NOT_FOUND`.

Envelope everywhere: `{ data, meta }`. `meta.available:false` + `meta.reason`
is the honest-empty marker — render `—`, never a sample value.

## 1. GET /student/home — dashboard in one read

`sdata = { student, idCard, attendance, notices, events, achievements, transport, timetable, fees }`

| key | shape |
|---|---|
| `student` | `{id, fullName, admissionNo, rollNo, classId, className, status, schoolName, schoolCode, hasPhoto, photoUrl}` |
| `idCard` | `{stage, stageLabel, status, hasPhoto, pendingReprints, lastEventAt, steps[{key,label,state:done\|current\|todo}], available, reason}` — stages: `photo, proof, approved, printing, delivered` (from `card_events`) |
| `attendance` | `{months[{month,present,absent,late,leave,workingDays,marks,percent}], term{...same}, leaveSupported:false, available, reason}` |
| `notices` | `{items[{id,title,body,createdAt,readAt,targetScope}], unread, total}` (first 3) |
| `events` | `{items:[], available:false, reason:'no-events-table'}` |
| `achievements` | `{count, shared, available:false, reason:'no-social-cards-table'}` |
| `transport` | `/student/transport` `data` or `null` (`meta` reason `no-assignment`) |
| `timetable` | `{today[{period,startTime,endTime,subject,room,teacherName}], dayOfWeek, available, reason}` |
| `fees` | `{upiId, feeAmount, paymentLink, feeQr, upiLink, configured}` (school-level, real) |

`meta = { available:true, generatedAt }`.

## 2. GET /student/id-card — already built (`student-identity`)

`{data:{student{id,admission_no,roll_no,full_name}, photo_url, template{template_id,name,version}, card{width,height,background,fields[],photo,qr}, verification_token, verify_url}}`
Companions: `GET /student/id-card/pdf` (watermarked PDF),
`GET /student/id-card/payload` (Form Settings fields + `missingRequired` +
`design`), `GET /student/id-card/events` (stage history),
`POST /student/id-card/reprint {reason, quantity?, note?}` → 201.
Photo/proof status for the home screen comes from `home.idCard`
(`hasPhoto`, `stage`, `pendingReprints`) — no duplicate route.

## 3. GET /student/attendance?month=YYYY-MM — marks by date

`data = [{id, attDate, period, status: present|absent|late, previousStatus, overrideReason, markedAt}]`
`meta = {available, count, month, months[], term, leaveSupported:false, reason}`
`months`/`term` are the prototype's month chips + 4 stat tiles. A malformed
`month` → 400 `VALIDATION`. The schema has no `leave` status (CHECK is
present|absent|late) → `leave:0, leaveSupported:false`.

## 4. GET /student/bus — live tracking (own bus)

`data = {studentId, studentName, route, vehicle, driverId, driverName, driverMobile, status: active|stale|no_signal, tripActive, lastFixAt, fix:{lat,lng,speed,heading,recordedAt,ageSeconds}|null, stops[{name,lat,lng,pickup,dropTime}], etaSeconds}`
`meta = {available, stopsAvailable, reason: 'no-route-stops'|undefined}`.
`fix` is null unless the trip is active AND the fix is ≤120s old — never a
fabricated coordinate (C75: live GPS stays a Phase 2 marker, the honest
status is the contract). `route_stops` (migration 0081) is read only when the
table exists; an older campus answers `stops:[]`, `etaSeconds:null`.
`data = null, meta.reason='no-assignment'` when the student has no bus.

## 5. GET /student/fees

`data = {studentId, school:{upiId, feeAmount, paymentLink, feeQr, upiLink, configured}, dues:null, ledger:[], payments:[]}`
`meta = {available:false, reason:'no-fee-ledger', paymentConfigAvailable}`
The school-level UPI/QR/pay-link block is real (school V-Card extras); a
per-student fee ledger does NOT exist in the schema (`payments` is the ID-card
print-order ledger) → honest-empty, no invented amounts.

## 6. GET /student/timetable — class schedule grid

`data = [{id, dayOfWeek(0=Sun..6=Sat), period, startTime, endTime, subject, room, teacherName}]`
`meta = {available, count, reason:'no-timetable-rows'|'module-disabled'}`.

## 7. GET /student/results

`{data: [], meta:{available:false, reason:'no-exam-results-table'}}` — there is
no exam/marks table in the schema (0001..0081). Render `—`; the gap is a
backend task, never a fabricated grade.

## Known data gap (not a code bug)

The demo login `student@demo.edumid` is a `users` row with the `student` role
but NO linked `students` row, so every `/student/*` route answers 404
`STUDENT_NOT_FOUND` for it. The roster student `DEMOADM001` (Aarav Sharma,
Class 10-A) has real attendance + notices but `students.user_id = NULL`. Fix =
provision the D-021 login for that student (school-side flow, writes a `users`
row) — needs owner approval, it is a DB write.
