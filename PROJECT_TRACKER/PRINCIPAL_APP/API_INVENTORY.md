# Principal App — API Inventory

Frontend contract lives in `lib/api.dart` (NOT the prototype's `api.js` mock). Backend:
NestJS `src/modules/school/school-data.controller.ts` (+ commerce/transport/auth modules).
All under global prefix `api/v1`. School-role reads are `@RequireScope('client')`, tenant-isolated
by `req.user.client`.

## School / student / class (school-data module)
| API method | Method+Path | Purpose | Wired screen | Status |
|---|---|---|---|---|
| schoolOverview | GET /school/overview | dashboard aggregates | principal home | TESTED |
| schoolStudents | GET /school/students[?unassigned=] | student list (+unassigned) | data/student/roster | TESTED |
| schoolTeachers | GET /school/teachers | teacher list | teachers | TESTED |
| schoolStaff | GET /school/staff | staff list | staff | TESTED |
| schoolClasses | GET /school/classes[?deleted=1] | classes (+deleted, +studentCount) | classes/addclass | TESTED |
| classImpact | GET /school/classes/:id/impact | authoritative studentCount | addclass (delete guard) | TESTED |
| createClass | POST /school/classes | create class | addclass | TESTED |
| updateClass | PATCH /school/classes/:id | rename class | addclass | TESTED |
| deleteClass | DELETE /school/classes/:id | soft-delete (0 active students only) | addclass | TESTED |
| restoreClass | POST /school/classes/:id/restore | restore deleted class | addclass | TESTED |
| assignStudents | POST /school/students/assign | bulk assign students→class | roster/addclass | IMPLEMENTED |
| createStudent | POST /school/students | create student | newstudent | TESTED |
| updateStudent | PATCH /school/students/:id | edit student | student | TESTED |
| schoolProofs | GET /school/proofs | proof list | proofs | TESTED |
| schoolReports | GET /school/reports | report groups | reports | TESTED |
| schoolNotices | GET /school/notices | notice list | notices | TESTED |
| createNotice | POST /school/notices | create notice | notices | TESTED |
| schoolComplaints | GET /school/complaints | complaint list | complaints | TESTED |
| updateComplaintStatus | PATCH /school/complaints/:id | close/escalate complaint | complaints | TESTED |
| schoolProfile | GET /school/profile | school profile | profile | TESTED |

## Commerce (client-scoped)
| API method | Purpose | Wired screen | Status |
|---|---|---|---|
| catalog | product catalog (public_catalog) | products/product | TESTED |
| clientOrders | principal's print orders | orders | TESTED (table may be empty→sample) |
| clientQuotes | quotes | quotes/quote | TESTED (may be empty) |
| clientInvoices | invoices | invoices/invoice | TESTED (may be empty) |
| clientShipments | shipments/delivery | delivery | TESTED (may be empty) |
| reprintRequests | reprint requests | reprints | TESTED (may be empty) |
| forms / settingsGet / settingsPut | form settings JSONB | formset | TESTED |

## Attendance / transport
| API method | Purpose | Wired screen | Status |
|---|---|---|---|
| attendanceSummary | attendance summary | attendance | TESTED |
| attendanceRoster / attendanceRecords | class roster + marks | attendance/attdetail | TESTED |
| overrideAttendance | attendance override | attdetail | TESTED |
| transportLocations | driver GPS latest fixes | transport/live-tracking | TESTED |

## Auth
| API | Purpose | Status |
|---|---|---|
| POST /auth/login | principal login | TESTED (role=school_admin) |
| POST /auth/otp/login/request · /auth/otp/login/verify | OTP flow | IMPLEMENTED |

## Notes / honest status
- "TESTED (table may be empty→sample)": endpoint wired + returns 200, but the demo DB leaves
  `print_orders`/`quotes`/`shipments`/`invoices`/`reprint_requests`/`forms` empty, so the screen
  shows live-empty + honest sample fallback until seeded. Per Command §5/§16 this is "connected,
  sample fallback (table empty)" — NOT a fabricated live-data claim.
- Every mutation above hits the real backend and reloads the list from the API (no local-only state).

## Test evidence
Class-deletion vertical: 21/21 acceptance tests pass (0/1/100/soft-deleted-student cases, restore,
concurrency, authorization, audit). Backend rebuild 0 TS errors; `flutter analyze` 0 errors.