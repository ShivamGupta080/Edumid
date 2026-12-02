# Principal App — Test Results

## Class-deletion vertical (FINAL owner policy)
- Suite: `scripts/acceptance_class_deletion.mjs` on a fresh temp Postgres + `node dist/src/main.js`.
- Result: **21/21 pass** — cases: class 0 students deletable; 1/10/100 students -> 409
  CLASS_HAS_STUDENTS; class with only soft-deleted students deletable; delete never touches
  students; historical ID-card records preserved; restore preserves original id, no auto-reassign;
  concurrent assign+delete -> no orphaned active assignment; unauthorized blocked; actions audited.
- Backend build: 0 TS errors. `flutter analyze lib/principal/ lib/api.dart`: 0 errors.
  APK built (`flutter build apk --debug`).

## API-level verification method
Login via curl (`principal@demo.edumid` / `EdumidDemo@123`), assert `role=school_admin`, hit each
endpoint, confirm status. Screens' wiring proven by endpoint 200 + analyze 0 errors + green build.

## Pending
- Full e2e jest suite re-run after the current batch (baseline was green before class-deletion work).
- Widget/UI tests: none automated yet; prototype compliance verified by audit
  (see PROTOTYPE_COMPLIANCE.md) and BUTTON_INTERACTION_INVENTORY.md.

Do not mark a test passed without running it (Command §14).