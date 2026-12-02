# Principal App — Workflow Traceability
End-to-end journeys (Command §9): frontend -> API -> DB -> UI -> next screen.

| # | Workflow | Screens | API | Status |
|---|---|---|---|---|
| 1 | Login -> dashboard | login->principal | /auth/login | TESTED |
| 2 | Auth recovery | forgot->otp->resetpass | /auth/otp/* | IMPLEMENTED |
| 3 | Class create/edit/delete/restore | classes->addclass | /school/classes* | TESTED (21/21) |
| 4 | Student add + assign to class | newstudent->data/roster | /school/students, /students/assign | IMPLEMENTED |
| 5 | Attendance mark + override | attendance->attdetail | attendance*, overrideAttendance | IMPLEMENTED |
| 6 | ID-card project -> design -> proof | projects->studio->proofs | schoolProofs | INTEGRATED |
| 7 | Order/quote/invoice/delivery | products->checkout->orders/invoices/delivery | client* | INTEGRATED (sample fallback, demo tables empty) |
| 8 | Reprint request/approval | reprints | reprintRequests | INTEGRATED (sample fallback) |
| 9 | Complaint raise->close/escalate | complaints | schoolComplaints, PATCH status | IMPLEMENTED |
| 10 | Notice publish | notices | createNotice | IMPLEMENTED |
| 11 | Transport GPS tracking | transport->live-tracking | transportLocations | TESTED |
| 12 | Teacher/staff onboarding | newteacher/newstaff->members | createTeacher/createStaff | IMPLEMENTED |
| 13 | Form settings edit | formset | settingsGet/Put | IMPLEMENTED |

Status values: NOT_STARTED/IN_PROGRESS/IMPLEMENTED/INTEGRATED/TESTED. Update per verification.
TESTED requires an actual run/evidence (API 200 + UI state change), not code-written.