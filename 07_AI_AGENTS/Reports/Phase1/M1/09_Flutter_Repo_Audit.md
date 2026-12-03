# EDUMID — EXISTING FLUTTER REPOSITORY AUDIT (M1 / PRS §7.2 Step 0)

> M1 (Step 0) deliverable · 03 Dec 2026 · Closes Pre-M1 review finding **MR-6 / R-6**:
> "§7.2 Step 0 requires _audit the existing Flutter repository_ — not in M1 tasks."
> Read-only audit. **No code was modified** by this audit (48h-directive rule: inspect, do not rewrite).
> Evidence is from `03_SOURCE_CODE/mobile` at commit `4733a3a`.

## 1. Verdict

The existing Flutter app is a **substantial, coherent, working codebase** — not a stub or a sketch. It
is a production-shaped Material You app with 16 role apps, a shared M3 design system, an 88-method API
client, and a working role router. **It is ready to be the M7 (Mobile) foundation, NOT a throwaway.**

**Two gaps must be closed before M7 relies on it:** (1) **test coverage is far too low** (517 test LOC
vs 54,198 lib LOC ≈ 1%, no `integration_test/` e2e suite); (2) `school_app.dart` is a **1,066-line single
file** (a refactor-split candidate before it grows further).

## 2. Scale & structure

| Metric | Value |
| --- | --- |
| lib/ LOC | **54,198** (all `lib/**/*.dart`) |
| Role app files | **16** (`lib/*/*app.dart`) |
| Routes in `role_router.dart` | **20** role cases |
| API client methods | **88** (`lib/api.dart`) |
| M3 design-system files | **4** (`lib/m3/`: components, motion, scaffold, theme) |
| Test files | **5** (517 LOC) |
| `integration_test/` e2e suite | **none** |
| `flutter analyze lib/` | **0 errors, 0 warnings** (info const-hints only) |

## 3. Role coverage (role_router)

`case '…'` present for: `student, parent, teacher, principal, super_principal, school_admin,
school_coordinator, staff, vice_principal, school_accountant, main_vendor, vendor_admin, operator,
designer, production_designer, production_manager, prepress, driver, super_admin, pending_applicant`.

- **20 roles routed** — full school-side + vendor/platform-side coverage, matching C23 + C88/C89 +
  C15 (accountant) + the super-principal model (D-019).
- `vice_principal_app.dart` is a **thin config wrapper over the shared `SchoolApp` shell**
  (`SchoolRoleConfig(label: 'Vice Principal', seed: 0xFF6A4FB3, finance: false)`) — legitimate
  reuse, not a stub.
- `school_app.dart` (1,066 LOC) is the largest and hosts the shared school-scoped shell for
  school_admin/coordinator/vice_principal.

## 4. Auth & routing wiring

- `main.dart` → `runApp(EdumIdApp())` → `LoginScreen(api: Api())`.
- `login_screen.dart` calls `RoleRouter.homeFor(role, api)` on successful auth (pushReplacement).
- **The backend resolves the role** — no client-supplied role selector (PRS §13.5, C23); the router
  switches on the server-issued role key.

## 5. API client (`lib/api.dart`)

88 endpoint methods: **43 GET, 18 POST, 11 PATCH, 1 PUT** + delete calls. Covers the client-scoped
(`/client/*`), school-scoped (`/school/*`), and platform/vendor surfaces the role apps call.
`Api` is a concrete subclassable class (widget tests override `clientInvoices()`), which is why the
role widget tests need no network.

## 6. Design system (`lib/m3/`)

`m3_theme.dart` (color engine from seed), `m3_scaffold.dart` (AppScaffold), `m3_components.dart`
(StatCard, KpiTile, SectionCard, M3ListItem, PrPill, PrActionChip, PrBanner, StatusChip, StatGrid,
showBlockedDialog, PillTone, M3Type), `m3_motion.dart`. Role apps build on this shared vocabulary —
no duplicated per-role design systems.

## 7. Offline / local surfaces

`local_db.dart` + `sync_service.dart` present (offline-first foundation), plus `capture_screen.dart`
(photo capture), `roster_screen.dart`, `student_record.dart`, `auth_screens.dart`, `otp_login_screen.dart`,
`pending_approval_screen.dart`. The designer surface is under `lib/designer/` (shared designer).

## 8. Honest-blocked discipline

The role apps follow P-113: where no client/school-scoped backend endpoint exists, the screen renders
faithful sample data + a `showBlockedDialog` with the exact reason (verified in `accountant_screens.dart`
for settlement/expenses/periods/reconcile/P&L; `principal` screens for vendor-platform finance). No
fake-success paths; dead buttons are removed, not stubbed (see the accountant commit history).

## 9. Gaps & recommendations (pre-M7)

| ID | Gap | Severity | Recommendation |
| --- | --- | --- | --- |
| G-1 | Test coverage ≈ 1% (517 LOC vs 54,198 LOC); 5 test files | **High** | Add unit + widget tests per role app; target the finance/auth/scoping paths first |
| G-2 | No `integration_test/` e2e suite | **High** | Add a role-login → core-flow smoke suite (F7 gate before M7) |
| G-3 | `school_app.dart` = 1,066 LOC single file | Medium | Split into shell + screens before M7 grows it |
| G-4 | API endpoint coverage vs backend not inventoried | Medium | **VERIFIED 03 Dec 2026:** all 35 `api.dart` paths resolve to real backend controller routes (120 routes across `src/**/*.controller.ts`) — no fabricated/mock-only endpoint in the mobile client. `/client/invoices`, all `/school/*`, all `/finance/*` present; access is scope-gated (client vs vendor/super_admin), matching the honest-blocked design. |
| G-5 | Prototype track (`02_DESIGN/`) not owner-audited for reuse | **High** | Owner reuse decision (Pre-M1 review R-5 / deliverable 05) before prototypes drive production UI |
| G-6 | `school_accountant` role-key fix committed; verify the migration applies cleanly on a fresh DB | Medium | **VERIFIED 03 Dec 2026 (SQL/schema level):** `0030_accountant_role.sql` is `INSERT … VALUES ('school_accountant',…) ON CONFLICT (key) DO NOTHING`; `roles.key` is `VARCHAR(60) NOT NULL UNIQUE` (migration 0001 L44), so re-apply is provably a no-op — additive, idempotent, no existing row altered, no permission keys added (client-scope routes check no grant). |

## 10. Relationship to the roadmap

This audit satisfies the roadmap M1 (Step 0) item "audit existing Flutter repo". The Flutter app is
the **M7 (Mobile) foundation**; the roadmap correctly builds the backend foundation (M2–M6) before the
mobile layer is hardened (G-1/G-2). No M7 work starts until M2–M6 core is done and G-1/G-2 are closed.
