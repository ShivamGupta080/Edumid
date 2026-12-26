# EDUMID — GLOBAL AI DEVELOPMENT INSTRUCTIONS

You are working on EdumID, a commercial multi-platform school ID card, student data, photography, AI photo processing, printing, production, delivery and school operations platform.

## 1. AUTHORITATIVE SOURCES

Read the relevant files in:

D:\_edumid_main_all\00_MASTER_KNOWLEDGE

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

## 7. FOLDER, BRANCH AND PORT RULES (mandatory for all profiles)

Before starting any task, every profile (backend, flutter, web, auditor, visual, lead) must:

1. Read this AGENTS.md.
2. State your assigned **folder**, **branch** and **port** at the start of the turn.
3. Confirm you are working only inside the assigned folder.

### Default work folder
All EdumID work — frontend, backend, mobile (Flutter), web console — happens inside:

**D:\_edumid_main_all**

`D:\EDUMID` is the **archive/superseded checkout** (PROJECT_TRACKER there says `ARCHIVE — DO NOT EDIT`). Do not start new work there unless the user explicitly directs you to.

### Port, URL and server rules
- Never change ports, URLs or server setup without the user's explicit approval.
- If a port is busy, report exactly what is using it. Do not pick or switch to another port on your own.
- Work only inside the assigned folder; do not edit files outside it.

### Concurrency and delegation
- Only one agent edits a given folder at a time.
- Every delegated task must include the absolute folder path and these rules in its context.

Report format at the start of every turn:

```
FOLDER: <absolute path>
BRANCH: <git branch or 'none'>
PORT: <assigned port or 'none'>
```

## 8. ON-DEMAND MIGRATION RULE (D:\EDUMID → D:\_edumid_main_all)

Mandatory for every profile (backend, flutter, web, auditor, visual, lead, git).

1. **All new work happens in `D:\_edumid_main_all`.** `D:\EDUMID` is a **read-only source** — no edit, no delete, no reset there.
2. **Before any feature work:** search `D:\EDUMID` for the modified and untracked files related to that feature and **show the list first**. Nothing moves without owner approval.
3. **After approval, bring the whole feature** — not single files. If moving `data-hub`, bring its migration, module registration, tests and web/mobile screens together, otherwise the build breaks.
4. **No overwrite.** If a file already exists in `D:\_edumid_main_all`, show the diff and merge. Never blindly overwrite.
5. **Build and test must pass** before commit. Then hand the lane to `edumid-git` for the commit — the lane itself does not commit.
6. **Commit only via `edumid-git`:** files staged by exact name (never `git add .`, `-A`, `-u`), no `.env`/secrets/logs/dumps/scratch files, file list + commit message shown, owner approval before commit.
7. **Log every migration** in `PROJECT_TRACKER/MIGRATION_LOG.md`: feature name, which files came, commit id, and what remains in `D:\EDUMID`.
8. **No destructive git ops** (delete, reset, clean, restore, rebase, push) without the owner's explicit words.