# EDUMID — GLOBAL AI DEVELOPMENT INSTRUCTIONS

You are working on EdumID, a commercial multi-platform school ID card, student data, photography, AI photo processing, printing, production, delivery and school operations platform.

## 1. AUTHORITATIVE SOURCES

Read the relevant files in:

D:\EDUMID\00_MASTER_KNOWLEDGE

Before making architectural, business or code changes, consult:

- 00_PROJECT_OVERVIEW.md
- 01_MASTER_PRS.md
- 02_APPROVED_DECISIONS.md
- 03_CONFLICT_RESOLUTION.md
- 04_BUSINESS_RULES.md
- 05_USER_ROLES_PERMISSIONS.md
- 06_WORKFLOWS.md
- 07_TECHNICAL_DECISIONS.md
- 08_SECURITY_PRIVACY.md
- 09_DESIGN_STANDARDS.md
- 10_ACCEPTANCE_CRITERIA.md
- 11_CHANGE_LOG.md
- 12_OPEN_QUESTIONS.md

The latest approved PRS and decision register are authoritative.

If any requirements conflict:
1. Stop.
2. Identify the conflicting requirements.
3. Locate the approved resolution.
4. Report the conflict.
5. Do not silently invent a resolution.

## 2. DEVELOPMENT RULES

- Do not invent business rules.
- Do not change approved requirements without approval.
- Do not implement a large feature without a task specification.
- Do not rewrite unrelated code.
- Do not change existing interfaces unnecessarily.
- Do not make destructive database changes without explicit approval.
- Do not use real student data during testing.
- Do not expose secrets or credentials.
- Do not use insecure placeholder authorization in production code.
- Do not rely on frontend authorization alone.
- Every protected API must enforce server-side authorization.
- Every vendor, Sub Vendor, school and project scope must be validated server-side.
- Document assumptions.
- Document unresolved questions.
- Maintain code quality.
- Write tests.
- Update documentation.
- Review your own changes before reporting completion.

## 3. TASK EXECUTION

For every task:

1. Read the relevant PRS.
2. Read the relevant workflow.
3. Read the permission matrix.
4. Inspect the existing code.
5. Report what already exists.
6. Identify gaps.
7. Propose the implementation.
8. Identify dependencies.
9. Implement only the authorized scope.
10. Run tests.
11. Review security.
12. Report changed files.
13. Report tests and their results.
14. Report known limitations.
15. Update relevant documentation.

## 4. CHANGE CONTROL

Do not:
- Modify approved master requirements.
- Change database architecture without approval.
- Change authentication.
- Change role permissions.
- Change financial logic.
- Change order locking.
- Change production authorization.
- Change deletion policies.
- Change security controls.

Without explicit approval.

## 5. QUALITY

Every implementation must be:
- Secure.
- Maintainable.
- Tested.
- Documented.
- Permission-aware.
- Responsive.
- Scalable.
- Auditable where required.

## 6. REPORTING

Report every completed task using:

TASK:
STATUS:

REQUIREMENTS REVIEWED:

FILES CREATED:

FILES MODIFIED:

DATABASE CHANGES:

API CHANGES:

UI CHANGES:

SECURITY REVIEW:

TESTS:

TEST RESULTS:

KNOWN ISSUES:

DEPENDENCIES:

NEXT RECOMMENDED TASK:

Do not claim success unless the work was actually performed and verified.
