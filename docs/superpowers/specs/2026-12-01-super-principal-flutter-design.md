# EdumID — Super Principal Flutter App: Implementation Design (ADR-002 / ADR-004)

**Date:** 01 Dec 2026
**Status:** Owner-authorized Phase 1 implementation (owner decision: "I GO WITH B" = full app)
**Scope:** Port the approved Super Principal mobile design into the Flutter app and produce an Android build.

## Intent & why

The Super Principal role is owner-approved (ADR-004 / D-019, Option A): a school-side role **above** campus
Principals, overseeing multiple campuses via the base-unsuffixed school code. The M3 Material You design is
complete and approved (`02_DESIGN/Mobile_Design/super_principal_app_prototype.html`, 36 screens, `SP_AAA_`
namespace, seed `#4F46E5`). ADR-002 approved **Flutter** as the mobile framework. The owner now authorizes
putting that design into the Flutter app (`03_SOURCE_CODE/mobile`) and building the Android APK.

## Goals / non-goals / anti-goals

- **Goal:** Flutter implementation of the full Super Principal app (campus gate + all 36 screens), wired into
  role routing, Material You themed from the prototype's seed, producing a working Android (debug) build.
- **Non-goal:** No new business rules, no backend endpoints, no production signing. Screens without an existing
  endpoint render clearly-marked demo/sample data (per prototype-porting rule).
- **Anti-goal:** Do NOT treat this as permission to bypass the C28 cross-campus privacy review for a PRODUCTION
  build. This is a debug/validation build; production release stays gated on C28 + formal §26 change control.

## Constraints (approved, not open)

- **ADR-002:** Flutter is the framework. Reuse the existing Flutter repo (audit passed — it builds).
- **ADR-004:** Super Principal is design-phase-only by the ADR text; the OWNER has explicitly instructed
  implementation ("build start karo", "I GO WITH B"), which is the authority to proceed. Recorded here.
- **C28:** cross-campus student-data privacy review required BEFORE production build — NOT before this debug build.
- **PRS §15.3:** token carries a campus set for this role (backend scope; not implemented in this UI-only pass).
- **Prototype is the design source of truth.** Port faithfully — colors, spacing, screen inventory, flow.
- **Offline-first files must be preserved:** `lib/local_db.dart`, `lib/sync_service.dart`,
  `lib/student_record.dart`, `lib/capture_screen.dart` are untouched.

## Approaches considered

| Option | Trade-off | Outcome |
|---|---|---|
| A — Core slice first | Fast working APK, incremental screens | Considered; owner chose B (full app) |
| **B — Full app (chosen)** | Complete parity; large port, done in stages | **OWNER CHOSE B** |
| C — Toolchain-only build | Fastest but not the SP app | Rejected |

## Parts of the how (owner-decided / my calls)

- **Architecture:** `lib/sp/` — `sp_theme.dart` (Material You from `ColorScheme.fromSeed(#4F46E5)`), `sp_data.dart`
  (SP_CAMPUSES + scoped demo data + scope resolver), `sp_app.dart` (campus gate → shell → nav), `sp_screens/*.dart`
  (one file per screen group, so screens can be ported in parallel by ≤2 sub-agents later).
- **Campus gate:** app boots to a campus picker (`SP_campus: null` sentinel). Pick a campus code or `ALL`, confirm
  (`campus-confirm`) before any nav is reachable. Scope resolver `inScope(unit)` drives every section.
- **Scope rule:** every dashboard section derives from the scope resolver, NOT base single-unit arrays; counts are
  derived from records, never a hand-maintained master field.
- **Nav:** M3 bottom nav caps at 5; more destinations via a "More" sheet; `NavigationRail` (≥600px) lists all.
- **Screens:** the 36 `SCREENS` array entries ported in order; screen-number badges `SP1..SP36` derived from index.
- **Routing:** add `super_principal` case to `RoleRouter.homeFor` → `SuperPrincipalApp`.
- **Build:** debug APK (toolchain validation); production later, post-C28.

## What's left to the builder

Screen-by-screen detail fidelity is the porting task; where the prototype has no backend endpoint, render the
prototype's demo data clearly marked. Verify with `C:/flutter/bin/flutter analyze` (no issues) + `flutter test`
(passes) after each stage; build the APK outside sub-agents (too slow for them).
