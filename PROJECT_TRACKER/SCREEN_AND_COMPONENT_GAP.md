# EdumID — Screen Inventory + Component Count Gap (prototype vs real app)

**Date:** 2026-12-25 · **Prototype truth:** `02_DESIGN/Mobile_Design/*_hermes.html` (owner update 2026-12-25 22:04–23:27)

## How these numbers were produced (honesty labels)

| Number | Source | Exactness |
|---|---|---|
| Prototype screens | `data-screen="…"` values grepped from each prototype | exact |
| C-number | the prototype's own inline `{screen:"Cnn"}` map | exact |
| Prototype cards / buttons | headless Edge renders the screen (`state.screen`+`render()` or `<PREFIX>_screen*()`), then counts `.stat-card .card .quick-card .kpi-tile .class-tile .list-item .req-card .notice-item` and `button + [data-act] + .chip` | **live DOM, exact** — includes the shared app-bar/nav chrome (~25–50 buttons per screen) |
| App screens built | quoted route id found in `lib/<role>/*.dart` (data/push/audio files excluded); 0 hits = no route entry | exact (presence), not behaviour |
| App cards / buttons | source count of card constructors and button widgets per file (`FLUTTER_COMPONENT_COUNTS.json`) | source-derived, **excludes shared nav/shell** |

> Because the prototype number includes nav chrome and the app number does not, a raw delta is **directional**, not a pixel diff.
> The unambiguous findings are the MISSING screens and the screens with **0 cards in the app**.

## 1. Screen inventory per role

**"Prototype screens" = real screens only.** A `data-screen` id that has no `case '<id>':` in the
prototype's dispatcher renders the DEFAULT/home screen — counted separately as `phantom`, never as a
missing screen to build (`PROJECT_TRACKER/SCREEN_REAL_VS_PHANTOM.json`).

| Role | Prototype screens (real) | Built | Missing (real) | Shared-auth (not missing) | phantom ids | Flutter dir |
|---|---|---|---|---|---|---|
| student | 19 | 15 | 0 | 5 | cards, data | yes |
| parent | 18 | 15 | 1 | 4 | cards, data, student | yes |
| teacher | 29 | 25 | 0 | 5 | data | yes |
| principal | 49 | 42 | 4 | 3 | — | yes |

### student — missing: none
### parent — missing: C01 support
### teacher — missing: none
### principal — missing: C08 cards, — credentials, — signup-pending, C01 support

## 2. C-screen catalogue — SHARED screens (app must build ONE widget and reuse it)

| C-no | screen id | roles | shared? |
|---|---|---|---|
| C01 | support | accountant, designer, driver, parent, principal, school_coordinator, staff, student, teacher, vendor_fe, vice_principal | **SHARED** |
| C02 | forgot | accountant, designer, driver, parent, principal, school_coordinator, staff, student, teacher, vendor_fe, vice_principal | **SHARED** |
| C03 | login | accountant, designer, driver, parent, principal, school_coordinator, staff, student, teacher, vendor_fe, vice_principal | **SHARED** |
| C04 | otp | accountant, designer, driver, parent, principal, school_coordinator, staff, student, teacher, vendor_fe, vice_principal | **SHARED** |
| C05 | profile | accountant, designer, driver, parent, principal, school_coordinator, staff, student, teacher, vendor_fe, vice_principal | **SHARED** |
| C06 | resetpass | accountant, designer, driver, parent, principal, school_coordinator, staff, student, teacher, vendor_fe, vice_principal | **SHARED** |
| C07 | social | accountant, driver, parent, principal, school_coordinator, staff, student, teacher, vendor_fe, vice_principal | **SHARED** |
| C08 | cards | accountant, driver, parent, principal, school_coordinator, staff, student, teacher, vice_principal | **SHARED** |
| C09 | more | accountant, designer, driver, parent, staff, student, teacher, vendor_fe | **SHARED** |
| C10 | notices/notifications | accountant, driver, parent, staff, student, teacher, vendor_fe | **SHARED** |
| C11 | signup | accountant, principal, school_coordinator, staff, student, teacher, vice_principal | **SHARED** |
| C12 | student | accountant, principal, school_coordinator, staff, student, teacher, vice_principal | **SHARED** |
| C13 | datahome | accountant, principal, school_coordinator, staff, teacher, vice_principal | **SHARED** |
| C14 | product | accountant, principal, school_coordinator, staff, teacher, vice_principal | **SHARED** |
| C15 | attendance | principal, school_coordinator, student, teacher, vice_principal | **SHARED** |
| C16 | notices | accountant, principal, school_coordinator, staff, vice_principal | **SHARED** |
| C17 | attdetail | principal, school_coordinator, teacher, vice_principal | **SHARED** |
| C18 | corrections | accountant, designer, staff, teacher | **SHARED** |
| C19 | products | principal, school_coordinator, teacher, vice_principal | **SHARED** |
| C20 | students | accountant, driver, staff, teacher | **SHARED** |
| C21 | access | principal, school_coordinator, vice_principal | **SHARED** |
| C22 | activity | principal, school_coordinator, vice_principal | **SHARED** |
| C23 | addclass | principal, school_coordinator, vice_principal | **SHARED** |
| C24 | attalerts | principal, school_coordinator, vice_principal | **SHARED** |
| C25 | cards | designer, vendor_fe | **SHARED** |
| C26 | checkout | principal, school_coordinator, vice_principal | **SHARED** |
| C27 | classes | principal, school_coordinator, vice_principal | **SHARED** |
| C28 | complaints | principal, school_coordinator, vice_principal | **SHARED** |
| C29 | data | principal, school_coordinator, vice_principal | **SHARED** |
| C30 | delivery | principal, school_coordinator, vice_principal | **SHARED** |
| C31 | formset | principal, school_coordinator, vice_principal | **SHARED** |
| C32 | invoice | accountant, principal, staff | **SHARED** |
| C33 | invoices | accountant, principal, staff | **SHARED** |
| C34 | newrequest | principal, school_coordinator, vice_principal | **SHARED** |
| C35 | newstaff | principal, school_coordinator, vice_principal | **SHARED** |
| C36 | newstudent | principal, school_coordinator, vice_principal | **SHARED** |
| C37 | newteacher | principal, school_coordinator, vice_principal | **SHARED** |
| C38 | orders | principal, school_coordinator, vice_principal | **SHARED** |
| C39 | projects | principal, school_coordinator, vice_principal | **SHARED** |
| C40 | proofs | principal, school_coordinator, vice_principal | **SHARED** |
| C41 | pupdates | principal, school_coordinator, vice_principal | **SHARED** |
| C42 | purchase | principal, school_coordinator, vice_principal | **SHARED** |
| C43 | reports | principal, school_coordinator, vice_principal | **SHARED** |
| C44 | reprints | principal, school_coordinator, vice_principal | **SHARED** |
| C45 | requests | principal, school_coordinator, vice_principal | **SHARED** |
| C46 | route | accountant, driver, staff | **SHARED** |
| C47 | settings | principal, school_coordinator, vice_principal | **SHARED** |
| C48 | staff | principal, school_coordinator, vice_principal | **SHARED** |
| C49 | studio | principal, school_coordinator, vice_principal | **SHARED** |
| C50 | teachers | principal, school_coordinator, vice_principal | **SHARED** |
| C51 | transport | principal, school_coordinator, vice_principal | **SHARED** |
| C52 | activity | designer | single |
| C53 | bus | parent, student | **SHARED** |
| C54 | gallery | accountant, staff | **SHARED** |
| C55 | gate | accountant, staff | **SHARED** |
| C56 | idcard | parent, student | **SHARED** |
| C57 | manifest | accountant, staff | **SHARED** |
| C58 | products | accountant, staff | **SHARED** |
| C59 | routes | accountant, staff | **SHARED** |
| C60 | schedule | accountant, staff | **SHARED** |
| C61 | staffid | accountant, staff | **SHARED** |
| C62 | tasks | accountant, staff | **SHARED** |
| C63 | timetable | student, teacher | **SHARED** |

## 3. Per-screen component counts — prototype (live DOM) vs app (source)

### student

App total (source): **40 cards / 36 buttons** across 13 files.

| C-no | screen | proto cards | proto buttons | app cards (file) | verdict |
|---|---|---|---|---|---|
| C15 | attendance | 1 | 48 | 17 (student_screens.dart) | check visually |
| C53 | bus | 1 | 39 | 17 (student_screens.dart) | check visually |
| — | documents | 1 | 42 | 17 (student_screens.dart) | check visually |
| C02 | forgot | 0 | 38 | 17 (student_screens.dart) | check visually |
| C56 | idcard | 4 | 49 | 17 (student_screens.dart) | check visually |
| C03 | login | 0 | 41 | 17 (student_screens.dart) | check visually |
| C09 | more | 20 | 57 | 17 (student_screens.dart) | check visually |
| C10 | notices | 0 | 44 | 17 (student_screens.dart) | check visually |
| C04 | otp | 0 | 39 | 17 (student_screens.dart) | check visually |
| C05 | profile | 7 | 48 | 17 (student_screens.dart) | check visually |
| — | qrverify | 2 | 40 | 17 (student_screens.dart) | check visually |
| — | reprint | 6 | 54 | 17 (student_screens.dart) | check visually |
| C06 | resetpass | 0 | 40 | 17 (student_screens.dart) | check visually |
| C11 | signup | 0 | 38 | 17 (student_screens.dart) | check visually |
| C07 | social | 1 | 54 | 17 (student_screens.dart) | check visually |
| C12 | student | 21 | 62 | 17 (student_screens.dart) | check visually |
| C01 | support | 2 | 37 | 17 (student_screens.dart) | check visually |
| C63 | timetable | 2 | 48 | 17 (student_screens.dart) | check visually |
| — | vcard | 2 | 40 | 17 (student_screens.dart) | check visually |

### parent

App total (source): **33 cards / 10 buttons** across 3 files.

| C-no | screen | proto cards | proto buttons | app cards (file) | verdict |
|---|---|---|---|---|---|
| — | attendance | 2 | 53 | 21 (parent_screens.dart) | check visually |
| C53 | bus | 2 | 42 | 21 (parent_screens.dart) | check visually |
| — | correction | 5 | 52 | 21 (parent_screens.dart) | check visually |
| C02 | forgot | 0 | 38 | 21 (parent_screens.dart) | check visually |
| — | home | 13 | 57 | 21 (parent_screens.dart) | check visually |
| C56 | idcard | 2 | 45 | 21 (parent_screens.dart) | check visually |
| C03 | login | 0 | 40 | 21 (parent_screens.dart) | check visually |
| C09 | more | 22 | 60 | 21 (parent_screens.dart) | check visually |
| — | notices | 0 | 56 | 21 (parent_screens.dart) | check visually |
| C10 | notifications | 0 | 56 | 21 (parent_screens.dart) | check visually |
| C04 | otp | 0 | 39 | 21 (parent_screens.dart) | check visually |
| C05 | profile | 0 | 38 | 21 (parent_screens.dart) | check visually |
| C06 | resetpass | 0 | 40 | 21 (parent_screens.dart) | check visually |
| C07 | social | 1 | 54 | 21 (parent_screens.dart) | check visually |
| C01 | support | 2 | 37 | 21 (parent_screens.dart) | check visually |
| — | verify | 1 | 54 | 21 (parent_screens.dart) | check visually |
| — | ward-dash | 15 | 54 | 21 (parent_screens.dart) | check visually |
| — | wards | 0 | 46 | 21 (parent_screens.dart) | check visually |

### teacher

App total (source): **0 cards / 22 buttons** across 4 files.

| C-no | screen | proto cards | proto buttons | app cards (file) | verdict |
|---|---|---|---|---|---|

### principal

App total (source): **22 cards / 143 buttons** across 20 files.

| C-no | screen | proto cards | proto buttons | app cards (file) | verdict |
|---|---|---|---|---|---|
| — | about | 0 | 52 | 0 (principal_extras.dart) | check visually |
| C21 | access | 11 | 73 | 0 (principal_extras.dart) | **GAP** |
| C22 | activity | 12 | 66 | 0 (principal_extras.dart) | **GAP** |
| C23 | addclass | 2 | 60 | 0 (principal_extras.dart) | check visually |
| C24 | attalerts | 7 | 72 | 0 (principal_extras.dart) | **GAP** |
| C17 | attdetail | 0 | 46 | 0 (principal_extras.dart) | check visually |
| C15 | attendance | 2 | 49 | 0 (principal_extras.dart) | check visually |
| C08 | cards | 1 | 46 | 0 (principal_extras.dart) | check visually |
| C26 | checkout | 1 | 48 | 0 (principal_extras.dart) | check visually |
| C27 | classes | 10 | 67 | 0 (principal_extras.dart) | **GAP** |
| C28 | complaints | 4 | 68 | 0 (principal_extras.dart) | check visually |
| — | credentials | 0 | 47 | 0 (principal_extras.dart) | check visually |
| C29 | data | 0 | 45 | 0 (principal_extras.dart) | check visually |
| C13 | datahome | 0 | 45 | 0 (principal_extras.dart) | check visually |
| C30 | delivery | 3 | 49 | 0 (principal_extras.dart) | check visually |
| C02 | forgot | 0 | 48 | 0 (principal_extras.dart) | check visually |
| C31 | formset | 7 | 154 | 0 (principal_extras.dart) | **GAP** |
| C32 | invoice | 0 | 46 | 0 (principal_extras.dart) | check visually |
| C33 | invoices | 5 | 46 | 0 (principal_extras.dart) | **GAP** |
| C03 | login | 0 | 51 | 0 (principal_extras.dart) | check visually |
| C34 | newrequest | 4 | 66 | 0 (principal_extras.dart) | check visually |
| C36 | newstudent | 5 | 54 | 0 (principal_extras.dart) | **GAP** |
| C16 | notices | 8 | 48 | 0 (principal_extras.dart) | **GAP** |
| C38 | orders | 3 | 56 | 0 (principal_extras.dart) | check visually |
| C04 | otp | 0 | 49 | 0 (principal_extras.dart) | check visually |
| — | principal | 24 | 114 | 0 (principal_extras.dart) | **GAP** |
| C14 | product | 0 | 76 | 0 (principal_extras.dart) | check visually |
| C19 | products | 0 | 76 | 0 (principal_extras.dart) | check visually |
| C05 | profile | 5 | 57 | 0 (principal_extras.dart) | **GAP** |
| C39 | projects | 9 | 47 | 0 (principal_extras.dart) | **GAP** |
| C40 | proofs | 5 | 153 | 0 (principal_extras.dart) | **GAP** |
| C41 | pupdates | 0 | 55 | 0 (principal_extras.dart) | check visually |
| C42 | purchase | 6 | 68 | 0 (principal_extras.dart) | **GAP** |
| — | quote | 0 | 46 | 0 (principal_extras.dart) | check visually |
| — | quotes | 6 | 46 | 0 (principal_extras.dart) | **GAP** |
| C43 | reports | 0 | 48 | 0 (principal_extras.dart) | check visually |
| C44 | reprints | 10 | 57 | 0 (principal_extras.dart) | **GAP** |
| C45 | requests | 6 | 61 | 0 (principal_extras.dart) | **GAP** |
| C06 | resetpass | 0 | 50 | 0 (principal_extras.dart) | check visually |
| C47 | settings | 13 | 61 | 0 (principal_extras.dart) | **GAP** |
| C11 | signup | 0 | 52 | 0 (principal_extras.dart) | check visually |
| — | signup-pending | 0 | 48 | 0 (principal_extras.dart) | check visually |
| C07 | social | 1 | 64 | 0 (principal_extras.dart) | check visually |
| C48 | staff | 6 | 138 | 0 (principal_extras.dart) | **GAP** |
| C12 | student | 0 | 46 | 0 (principal_extras.dart) | check visually |
| C49 | studio | 3 | 90 | 0 (principal_extras.dart) | check visually |
| C01 | support | 2 | 46 | 0 (principal_extras.dart) | check visually |
| C50 | teachers | 12 | 264 | 0 (principal_extras.dart) | **GAP** |
| C51 | transport | 8 | 129 | 0 (principal_extras.dart) | **GAP** |

## 4. Verdict — build order

| Role | Real proto screens | Real screens missing in app | proto cards | app cards (files) | verdict |
|---|---|---|---|---|---|
| student | 19 | none | 112 | 40 (13 files) | screens complete — remaining work is component fidelity (§3) |
| parent | 18 | C01 | 104 | 33 (3 files) | build the missing screen, then component fidelity |
| teacher | 29 | none | 104 | 0 (4 files) | **worst component gap** — screens exist, cards do not |
| principal | 49 | C08, credentials, signup-pending, C01 | 201 | 22 (20 files) | 4 real screens missing + 22 cards for 201 proto cards |

Order: **student component fidelity → parent (1 screen + components) → teacher (0 cards → full design system) → principal (4 screens + components)**.
Every **SHARED** C-no in §2 must be ONE Flutter widget reused by every role that lists it — never forked per role.
