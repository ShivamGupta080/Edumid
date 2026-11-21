# EDUMID — APPROVED PRODUCT & BUSINESS DECISIONS

Version: 2.0 Reference

## 1. Platform Administration
- The platform has one Primary Owner.
- The Primary Owner may appoint or remove Super Admins.
- Multiple Super Admins are permitted.
- Super Admins operate within platform-authorized permissions.

## 2. Vendor Registration
- New vendor applicants remain pending until approved and activated.
- Vendor Code validation is required.
- Valid Vendor Codes link applicants to the appropriate Main Vendor.
- Invalid or unlinked cases may route to a configurable Default Vendor queue.
- Main Vendor approval applies to linked applicants.
- Super Admins may override approval and assign final Main Vendor or Sub Vendor roles.
- Applicants must not access business data before approval and activation.

## 3. Vendor Hierarchy
- Main Vendors manage their permitted vendor hierarchy and assigned business.
- Sub Vendors access only their own permitted projects, schools and data.
- Sub Vendors must not access sibling Sub Vendor data or Main Vendor-direct projects unless specifically authorized.
- Main Vendor access to Sub Vendor data is restricted to approved project purposes and specified read-only areas unless additional authorization is granted.
- Vendor data access must be enforced on the server, not only the UI.

## 4. School Structure
- Schools may operate as independent campuses.
- School hierarchy is not assumed.
- School top-level roles include Principal, Teacher and School Staff.
- School Staff roles may be customized.
- School user permissions must be scoped to the authorized school.

## 5. Student Records
- Students are promoted through applicable school classes, including PG through Class 12.
- Class 12 students may transition to alumni status.
- Student photos must be square, 1:1.
- Admission Number cannot be changed by Teachers.
- Teachers edit only assigned classes and authorized fields.
- Teachers may soft-delete students in their assigned classes.
- Principals may soft-delete students across their school.
- Vendors may soft-delete students within their authorized scope.
- Soft deletion retains the student record but permanently deletes the active photo and derivatives according to the approved deletion workflow.
- Only Super Admins may permanently delete student records platform-wide.
- All relevant changes must be audited.

## 6. Teacher Verification
- Teachers verify assigned-class student information and proofs only.
- Teachers cannot perform unauthorized edits.
- Verify and Lock ends ordinary editing for the verified record.
- Authorized changes after locking require a controlled workflow.

## 7. Proof Approval
- Teachers review and verify their assigned-class proofs.
- Principal is the default final approver for school-wide proofs.
- Principal may delegate final approval to selected school users.
- Proof approval records approver, role, time and proof version.
- A revised proof requires fresh approval.

## 8. Print Orders
- A confirmed Print Order locks the relevant quantity, product specifications and billing details.
- After production begins, corrections must follow a controlled correction or reprint workflow.
- Print Order lifecycle:
  Draft → Awaiting Confirmation → Confirmed → In Production → Partially Dispatched / Dispatched → Delivered → Closed
- Cancelled and On Hold states must be supported.

## 9. Production
- Vendor/Admin releases orders into production.
- Production Manager verifies files, quantities, specifications and production readiness.
- Only an authorized Production Manager may start printing.
- Print Operators assist with production but do not independently start production.
- Vendor-set production priority is controlled by Vendor/Admin.
- Production Managers schedule jobs without independently changing Vendor-set priority.
- Production Managers may assign Machine Operators to production tasks.
- Production Managers may create and track reprint requests.
- Vendor/Admin approves reprint requests.
- Production Manager records dispatch.
- Delivery confirmation is completed by an authorized user.
- Production Managers have full student record access only within their assigned vendor/project scope and as required for production.
- Production Manager assignment is vendor-level.
- Super Admin or authorized Main Vendor assigns/removes Production Managers within permitted hierarchy.
- Removed Production Managers lose access to the assigned scope.

## 10. Vendor Field Executive
- Vendor Field Executives operate in the Mobile App only.
- Access is limited to assigned schools and projects.
- They collect student/staff details and photographs.
- They cannot access proof approval, payments, print orders or deletion controls.
- Changes and collection activities must be logged.
- Field Executives are distinct from Principal-created School Staff.

## 11. School Staff Categories
- Field Photographer/Data Collector: Mobile App only.
- Designer/Pre-Press: Web Portal only.
- Production Manager/Machine Operator: Web Portal or Tablet UI.
- Accountant/Billing Clerk: Web Portal only.

## 12. Attendance
- Class Teachers manage attendance for assigned classes.
- Subject Teachers may record subject-period attendance if enabled.
- Principal has read access and audited override capabilities.
- Attendance-related notifications may include SMS and configured calling features.

## 13. Public Ecommerce
- Ecommerce orders enter the Pending Assignment queue.
- Super Admin assigns a Main Vendor.
- Main Vendor may route orders to an authorized Sub Vendor.
- Customer, price and payment data must be permission-controlled.
- Advance/payment verification must occur before production.

## 14. Financial Management
- Financial visibility is role-based.
- GST configuration must be configurable.
- GST fields include GSTIN, legal company details, address, CGST, SGST, IGST, HSN/SAC and financial-year invoice numbering.
- Authorized users control company tax details.

## 15. Delivery
- Delivery supports multiple delivery and confirmation milestones.
- Client-visible milestones must not expose internal tasks or internal remarks.
- Physical printing and logistics are within EdumID operational scope.
- Delivery confirmation is controlled by authorization.

## 16. AI Photo Processing
- AI processing is asynchronous.
- Redis/BullMQ or an approved equivalent supports queued processing.
- Processing states include Queued, Processing, Success, Failed and Needs Review.
- Originals must remain unchanged.
- AI output must be reviewed before being applied where the workflow requires review.
- Photo processing must support background removal, cropping, enhancement and applicable approved processing steps.

## 17. Notifications
- Support the approved notification categories.
- Notifications must be role-aware and preference-aware.
- Channels may include configured app, SMS, email and other approved channels.

## 18. Security
- Server-side authorization is mandatory.
- Vendor, Sub Vendor, school and project isolation is mandatory.
- Rooted-device restrictions apply to the mobile application according to the approved policy.
- Sensitive actions must be auditable.
- Access must be revoked when assignments or permissions are revoked.

## 19. Technical Decisions
- MongoDB, PostgreSQL or hybrid DB decisions must be justified in writing by the developer and approved before finalization.
- Android technology decisions must include a comparison of Flutter, Kotlin and React Native or other approved candidates before selection.
- The technology stack must be evaluated for performance, cost, maintainability, security and platform coverage.

## 20. Performance
- Target operational throughput: approximately 50,000 ID cards per day.
- Target: generate a 10,000-record PDF in under 8 seconds, subject to benchmark verification and defined test conditions.
- Target PageSpeed score above 90 where applicable and achievable.
- Performance must be measured and documented.
