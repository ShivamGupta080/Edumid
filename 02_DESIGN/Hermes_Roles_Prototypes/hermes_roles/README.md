# Hermes UI applied to all role prototypes

Each `*_hermes.html` is the original prototype plus the same Hermes layer as the principal app. Original markup and logic are untouched; everything is additive.

| File | Role |
|---|---|
| principal_app_hermes.html | Principal (reference build) |
| super_principal_app_hermes.html | Super Principal |
| vice_principal_app_hermes.html | Vice Principal |
| owner_app_hermes.html | School Owner |
| school_coordinator_app_hermes.html | School Coordinator |
| teacher_app_hermes.html | Teacher |
| accountant_app_hermes.html | Accountant |
| staff_app_hermes.html | Staff |
| student_app_hermes.html | Student |
| parent_app_hermes.html | Parent |
| driver_app_hermes.html | Driver |
| designer_app_hermes.html | Designer / Pre-Press |
| operator_app_hermes.html | Machine Operator |
| vendor_fe_app_hermes.html | Vendor Field Executive |
| principal_proof_workflow_hermes.html | Principal proof workflow |
| principal_design_proof_studio_hermes.html | Principal design & proof studio |

## What each file now has
- Hermes palette (light and dark), glass, glow, gradients, new fonts
- Animated icons on stat cards, quick actions, list rows and bottom nav (motion chosen from the screen name: stamp, shake, sway, pulse, drive, spin, float)
- Automatic Full / Low / Ultra performance mode, plus the "Anim" button (Auto / Full / Low / Ultra) at bottom-left; `#full`, `#lite`, `#ultra` after the address force a mode
- Splash screen (skipped in Ultra), count-up numbers, press feedback, scroll progress line, haptics, offline notice
- School logo and name in every app bar
- ID-card tracker (where the role has one) loads inline and themed instead of from a missing relative file

## Same for Flutter
`HERMES_UI_HANDOFF.md` (previous package) applies to every role: the tokens, tiers, icon motions and splash are identical. Give the agent this folder as the visual reference for each role's screens.
