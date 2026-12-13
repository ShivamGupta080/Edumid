# EDUMID — Engineering Toolchain Recommendation

> Toolchain setup + evaluation ONLY · 02 Dec 2026 · **No application implementation, no Phase 1, no source/schema/migration/prototype/canonical-doc changes.**
> Only **Superpowers** installation/verification was authorized (and it is already installed — verified, not reinstalled). All other tools below are **evaluated, NOT installed**.
> Companion (untouched, untracked): the four reconciliation reports in `07_AI_AGENTS/Reports/Reconciliation/`.

---

## 1. Existing environment audit (verified on disk — nothing assumed)

| Item | Verified value | Source |
| --- | --- | --- |
| OS | Windows 11 (host) | environment |
| **WSL2** | **Available** — `wsl --status` → "Default Version: 2" | `wsl.exe --status` |
| Hermes Agent | **v0.23.3** (2026.9.24, stable), install method `git`, at `C:\Users\shiva\AppData\Local\hermes\hermes-agent` | `hermes --version` |
| Hermes plugin system | `install, update, auto-update, check-updates, remove, enable, disable, list, doctor, …` | `hermes plugins --help` |
| **Superpowers** | **ALREADY installed v7.0.2, status `enabled`, source `user`** | `hermes plugins list` |
| Git | 2.56.1.windows.1; user `Shivam gupta <shiva@local>`; **NO remote configured** (local-only repo) | `git --version`, `git config`, `git remote -v` |
| Node.js | **v26.12.1** | `node --version` |
| npm / pnpm | 12.2.2 / 12.15.0 | `npm -v`, `pnpm -v` |
| Python | **3.14.9** (no `pip` module) | `python3 --version` |
| **Java** | **NOT installed** (`java: command not found`) | `java -version` |
| **Flutter** | **3.24.5** stable (revision dec2ee5c1f, 2024-11-13) at `C:\flutter` — **NOT on PATH** | `C:/flutter/bin/flutter --version` |
| Backend test tooling | NestJS + **jest ^29.7.0**, supertest ^7.0.0, ts-jest, @nestjs/testing; `test:e2e` script; **22 e2e suites** in `03_SOURCE_CODE/backend/test/` | `package.json`, file listing |
| Backend OpenAPI | **NO `@nestjs/swagger` dependency; no `SwaggerModule`/`DocumentBuilder` in `main.ts`** → backend emits **no OpenAPI spec** | grep of `package.json` + `main.ts` |
| Web app | Next.js ^14.2.0 (React 18); scripts `dev/build/start/lint`; **NO Playwright/Cypress/Vitest/Puppeteer** | `03_SOURCE_CODE/web/package.json` |
| Flutter test deps | only `flutter_test` — **NO Patrol, NO integration_test, NO Maestro** | `03_SOURCE_CODE/mobile/pubspec.yaml` |
| CI | `.github/workflows/m1-ci.yml` only (postgres:16 service; applies migrations 0001/0002; runs `pnpm test:e2e`; sets session env `ACCESS_TTL=900`, `PERSISTENT_LOGIN_DAYS_SCHOOL=365`, `IDLE_TIMEOUT_SCHOOL=0`) | file read |
| Pre-commit | **No `.pre-commit-config.yaml`** | file check |
| Secret/SAST scanners | **Gitleaks, Semgrep, Maestro NOT on PATH** | `where.exe` |

**Audit conclusions:** a backend jest e2e suite and a CI job exist; there is **no web UI automation, no Flutter UI automation, no secret scanning, no SAST, no pre-commit hooks, and no OpenAPI contract** today. WSL2 is available. Java is absent.

---

## 2. Superpowers installation evidence (authorized item — verified, NOT reinstalled)

| Check | Result |
| --- | --- |
| Plugin installation | **Present** — `hermes plugins list` → `superpowers │ enabled │ 7.0.2 │ Superpowers skills │ user` |
| Enabled status | **`enabled`** |
| Install location | `C:\Users\shiva\AppData\Local\hermes\plugins\superpowers\` (contains `index.js`, `package.json`, `AGENTS.md`, `hooks/`, `skills/`, `docs/`, `scripts/`, `tests/`, `RELEASE-NOTES.md`) |
| Version | **7.0.2** (`package.json` `"version": "7.0.2"`; `RELEASE-NOTES.md` v7.0.2 dated 2026-11-03) |
| Available skills | **15 skills** on disk (§3) |
| Bootstrap availability | **Working** — the `using-superpowers` bootstrap was injected at session start and the methodology is active in this session |
| Hermes compatibility | **Verified** — skill invoked natively via Hermes loader (§ below) |
| Skill invocation | **Verified** — `skill_view("superpowers:verification-before-completion")` loaded the full skill body successfully (native Hermes `skills` tool, no fallback needed) |
| Version / update mechanism | `hermes plugins update superpowers` (or `hermes plugins update` for all); `hermes plugins check-updates` to check; `auto-update` to set unattended updates |

**Because Superpowers v7.0.2 is already installed, enabled, and invocation-verified, re-running `hermes plugins install obra/superpowers --enable` was intentionally NOT done** (it would be redundant and risks disturbing a working install). The authorized outcome — a verified, enabled Superpowers — is already satisfied.

---

## 3. Available Superpowers skills (15 on disk)

`brainstorming`, `diagnosing-superpowers`, `dispatching-parallel-agents`, `executing-plans`, `finishing-a-development-branch`, `receiving-code-review`, `requesting-code-review`, `subagent-driven-development`, `systematic-debugging`, `test-driven-development`, `using-git-worktrees`, `using-superpowers`, `verification-before-completion`, `writing-plans`, `writing-skills`.

**Evaluated for EdumID (the 9 named in the task):**

| Skill | EdumID value |
| --- | --- |
| using-superpowers | Session bootstrap / methodology entry — active |
| brainstorming | Pre-plan owner-decision exploration (respecting PRS authority) |
| writing-plans | Phase/module implementation plans (e.g. M1 foundation plan already present in `docs/superpowers/plans/`) |
| executing-plans | Disciplined step execution with progress tracking |
| subagent-driven-development | Parallel worker fan-out for independent modules |
| test-driven-development | Red-green-refactor for backend jest + new Patrol/Playwright suites |
| systematic-debugging | Root-cause on e2e/environment failures (e.g. the RCN-12 dev-DB crash) |
| requesting-code-review | Pre-commit review gates |
| verification-before-completion | **Already applied** in this engagement — evidence-before-claims (e.g. refusing to claim "62/62 PASS" without a clean run) |

**Standing rule honoured:** Superpowers is used as an *engineering methodology only* — it never overrides owner decisions, the canonical PRS, or approved business rules (EdumID authority hierarchy, §9 of the task).

---

## 4. Tool-by-tool compatibility assessment (evidence-based)

### 4.1 Gitleaks — secret detection
- **Latest:** v8.30.1 (21 Mar 2026). **License: MIT** (CLI). Single static **Go** binary. ~28.9k stars; last verified Nov 2026.
- Commands: `gitleaks git` (history), `gitleaks git --pre-commit --staged` (pre-commit), `gitleaks dir` (working tree, incl. `.gitignore`d), `gitleaks stdin`. `detect`/`protect` deprecated since v8.19.0. Outputs JSON/CSV/JUnit/SARIF.
- **Windows:** native (Go cross-compiled binary) — no WSL needed. Official pre-commit hook + `gitleaks/gitleaks-action@v3`.
- **EdumID fit:** **Excellent.** Directly addresses exposed Razorpay/Shiprocket keys, DB URLs, `.env` (the repo has `.env` with a live `DATABASE_URL`). Single binary, no runtime deps, Windows-native, MIT. Note: `gitleaks-action` since v2 is **not** MIT and needs a free `GITLEAKS_LICENSE` for org repos (personal repos need none) — prefer the plain CLI step in CI to stay fully MIT.

### 4.2 Playwright — web UI / browser E2E
- **Latest:** 1.65.1 (13 Nov 2026). **License: Apache-2.0.** ~100.6k stars. Chromium 158 / Firefox 159 / WebKit 27.2.
- **System requirements:** **Node.js 22.x / 24.x / 26.x**; **Windows 11+** (or WSL), Windows Server 2019+. 1.65 dropped Node 20.
- **EdumID fit:** **Excellent.** EdumID host = **Node v26.12.1 + Windows 11 → fully compatible.** Targets the Next.js 14 web console (`03_SOURCE_CODE/web`): login/auth flows, RBAC-gated dashboards, form/button verification, API-integration assertions, screenshot/visual-regression. Complements (does not replace) the existing backend jest suite.

### 4.3 Patrol — Flutter UI / integration E2E
- **Latest package:** 4.10.0 (prerelease 4.11.0-dev.1); min Dart SDK 3.8. **Apache-2.0**, free/open-source (LeanCode).
- **Compatibility table (patrol.leancode.co):** `patrol_cli 4.7.0+ / patrol 4.9.0+` → **minimum Flutter 3.32.0**. `patrol_cli 3.5.0–3.6.0 / patrol 3.14.0–3.15.2` → **minimum Flutter 3.24.0**.
- **EdumID fit — CONDITIONAL (version-gated):** EdumID is on **Flutter 3.24.5**. Current **Patrol 4.x requires Flutter 3.32.0 → INCOMPATIBLE** with the installed Flutter. A compatible path exists at **patrol ~3.14.x + patrol_cli 3.5.x (min Flutter 3.24.0)**, or the owner approves a **Flutter upgrade to 3.32+** (out of scope here; "do not upgrade existing dependencies without approval").
- **Why Patrol over plain `integration_test`:** adds native interactions `integration_test` cannot reach — permission dialogs, notifications, camera/photo flows, WebViews — exactly the Principal-app journeys (photo capture, camera permissions) named in the task. Gray-box (in-app process), Dart test language, widget-tree + state access, runs on real devices/emulators/device farms.

### 4.4 Semgrep — static security analysis (SAST)
- **Latest:** docs list **Windows (beta)**; native Windows support went **public beta Aug 2025** (issue #1330). Requires **Python 3.10+** (EdumID has 3.14.9). pip install works on Windows (beta) and via **WSL**; also Docker. Some features (Supply-Chain dynamic dep resolution `--allow-local-builds`) **not supported on Windows**.
- **License:** Semgrep CE engine is open-source; the hosted rules/registry and Pro/Platform are proprietary. *Exact CE licence (commonly LGPL-2.1) was not confirmed in this audit — verify before adoption.*
- **EdumID fit:** **Good, with a Windows caveat.** Valuable for NestJS/TS backend + Next.js/TS frontend SAST (unsafe patterns, injection, auth bypasses). Because native Windows is **beta**, for CI stability prefer running Semgrep **inside WSL2 (available)** or Docker; local dev can use the Windows-beta CLI.

### 4.5 Maestro — mobile journey automation
- mobile.dev; **YAML** flows; drives apps via the **accessibility tree (black-box)** — **no Flutter widget-tree or app-state access**. Free CLI (open-source); **Maestro Cloud paid**. Web support beta; **iOS = simulators only** in the OSS tool. Maestro 2.2 (Feb 2026) added visual regression. No project changes needed (CLI install).
- **EdumID fit — NOT recommended now (duplicate).** It overlaps Patrol's Android/iOS E2E role while giving up Flutter widget-tree/state access (slower, fewer assertion types). Adding it alongside Patrol = **duplicate mobile-E2E capability** for little measurable gain on a Flutter-first app. Revisit only if the owner later needs a framework-agnostic black-box suite or a no-project-change recorder.

### 4.6 OpenAPI Generator — API contract / client generation
- **Latest stable 7.28.0** (26 Nov 2026; master 7.29.0 SNAPSHOT). **Apache-2.0.** Java-based (requires a JRE/JDK). Client generators include **`dart`**, **`dart-dio`**; server generators include `typescript-nestjs-server` (beta); `typescript-nestjs` client (experimental). Dart helper packages exist (`openapi_generator`, `openapi_sdk_gen`).
- **EdumID fit — NOT READY (defer).** Two hard prerequisites are **absent**:
  1. The backend **emits no OpenAPI spec** — no `@nestjs/swagger`, no `SwaggerModule`/`DocumentBuilder` in `main.ts`. A spec source must first be added (a backend change → needs owner approval).
  2. **Java is not installed** (`java: command not found`) — required to run the generator.
- Value once enabled: a single source of truth for API contracts, auto-generated **Flutter/Dart** API client, backend API docs, and **contract-mismatch detection** between NestJS and the mobile/web clients. Defer until API-contract work is authorized.

---

## 5. Recommended tools

| Tool | Role | Verdict |
| --- | --- | --- |
| **Gitleaks** | Secret detection (pre-commit + CI) | **RECOMMEND** — MIT, single Windows binary, zero runtime deps, immediate value |
| **Playwright** | Web UI / browser E2E for Next.js console | **RECOMMEND** — Apache-2.0, Node 26 + Win11 compatible, complements backend jest |
| **Semgrep** | SAST for TS backend + frontend | **RECOMMEND (via WSL2/Docker for stability; Windows-beta acceptable locally)** — needs licence verification |
| **Patrol** | Flutter UI/integration E2E | **RECOMMEND as the primary Flutter UI framework — version-gated** (see §4.3). Requires an owner Flutter-version decision |
| **Superpowers** | Engineering methodology | **KEEP (already installed v7.0.2, verified)** |

## 6. Not-recommended tools (and why)

| Tool | Verdict | Reason |
| --- | --- | --- |
| **Maestro** | **NOT recommended now** | Duplicates Patrol's mobile-E2E role; black-box accessibility-tree driving loses Flutter widget-tree + state access; adds a 2nd framework = duplicate capability. Revisit only for cross-framework black-box/recording needs |
| **OpenAPI Generator** | **DEFER (not ready)** | Backend emits no OpenAPI spec and Java is not installed — two prerequisites must be approved/added first |

## 7. Installation commands (proposed — **NOT executed**; require owner approval)

```bash
# Gitleaks (Windows — single binary; pick latest from github.com/gitleaks/gitleaks/releases)
#   scoop: scoop install gitleaks   |   or download gitleaks_8.30.1_windows_x86_64.zip and put on PATH
gitleaks version
gitleaks git --redact                       # scan history
gitleaks dir --redact .                     # scan working tree

# Playwright (web console — Node 26 present)
cd 03_SOURCE_CODE/web
npm init playwright@latest                  # or: npm i -D @playwright/test && npx playwright install
npx playwright test

# Semgrep (prefer WSL2 for stability; Windows-beta also works)
python3 -m pip install semgrep              # WSL: pip install semgrep
semgrep --version
semgrep --config=auto <path>

# Patrol (Flutter) — FIRST resolve the Flutter-version gate (§4.3). Then:
cd 03_SOURCE_CODE/mobile
# if staying on Flutter 3.24.5:  dart pub add dev:patrol:^3.14.0   (+ patrol_cli 3.5.x globally)
# if Flutter upgraded to 3.32+:  dart pub add dev:patrol:^4.10.0   (+ patrol_cli 4.x)
dart pub global activate patrol_cli

# Superpowers (ALREADY installed v7.0.2 — command shown for reference/reinstall only)
hermes plugins install obra/superpowers --enable
hermes plugins update superpowers
```

## 8. Resource requirements

| Tool | Runtime | Disk (approx) | Notes |
| --- | --- | --- | --- |
| Gitleaks | none (static Go binary) | ~20 MB | Runs anywhere; CI-friendly |
| Playwright | Node 26 (present) | ~400 MB + browser downloads (~300 MB/browser) | `npx playwright install` fetches browsers |
| Semgrep | Python 3.10+ (have 3.14.9); or WSL2/Docker | ~200 MB + rule packs | Windows-beta; OCaml core bundled via pip |
| Patrol | Flutter 3.24.5 (present) + Android SDK/emulator | Android emulator ~2–4 GB; Gradle/build cache | Needs an Android emulator or device for runs |
| OpenAPI Generator (deferred) | **Java JRE/JDK (NOT installed)** | ~150 MB (Java) + JAR | Blocked on Java + @nestjs/swagger |
| Superpowers | Hermes (present) | already installed | v7.0.2 |

## 9. Maintenance and licensing considerations

| Tool | License | Maintenance |
| --- | --- | --- |
| Gitleaks | **MIT** (CLI); `gitleaks-action` since v2 has its **own (non-MIT)** licence + free `GITLEAKS_LICENSE` for org repos | Update binary on new tags; pin rev in pre-commit; refresh rules |
| Playwright | **Apache-2.0** | `npx playwright install` per version; pin `@playwright/test`; browsers update with releases |
| Semgrep | CE engine open-source; **registry/Pro proprietary** — **verify CE licence before adoption** | `pip install -U semgrep`; pin config/rules; review rule provenance |
| Patrol | **Apache-2.0** | **Version-coupled to Flutter** — every Flutter upgrade can force a Patrol/patrol_cli bump (see compatibility table) |
| Maestro (not rec.) | CLI open-source; Cloud paid | — |
| OpenAPI Generator (deferred) | **Apache-2.0** | Pin generator version; Java updates; regenerate on spec change |
| Superpowers | per upstream (obra/superpowers) | `hermes plugins update`; review RELEASE-NOTES on major bumps |

## 10. Windows 11 and WSL2 compatibility

- **Native Windows-friendly:** Gitleaks (Go binary), Playwright (Windows 11+, Node 26 ✓), Superpowers (Hermes-native, running now), Patrol (Flutter at `C:\flutter`; needs Android emulator — Windows-native).
- **WSL2-preferred:** **Semgrep** — native Windows is **beta**; WSL2 is **available** on this host ("Default Version: 2"), so run Semgrep inside WSL2 (or Docker) for stable CI-grade scans, using the Windows-beta CLI for convenience locally.
- **Blocked on Windows:** **OpenAPI Generator** — needs Java (absent) plus a backend OpenAPI spec (absent).
- **PATH gap:** Flutter is installed at `C:\flutter` but **not on PATH** — Patrol/patrol_cli commands will need `C:\flutter\bin` on PATH (an environment change → owner approval).

## 11. Integration architecture (division of responsibility)

```
OWNER (authority: decisions/gates > canonical PRS > approved rules > policy > prototypes)
        │
HERMES AGENT  ── master orchestrator · application-delivery owner · worker coordination ·
        │        persistent progress tracking · accountable for the whole app
        │
        ├── SUPERPOWERS (methodology): brainstorm → writing-plans → executing-plans /
        │     subagent-driven-development → TDD → systematic-debugging →
        │     requesting-code-review → verification-before-completion
        │
        └── VERIFICATION TOOLS (each gated by owner approval before install):
              • Gitleaks   → secrets (pre-commit + CI gate)
              • Playwright → web E2E (Next.js console)
              • Patrol     → Flutter E2E (Principal app journeys)   [version-gated]
              • Semgrep    → SAST (WSL2/Docker in CI)
              (OpenAPI Generator → API contract/client, DEFERRED)
```
Hermes remains accountable for complete delivery; **no tool, plugin, skill, or worker overrides owner-approved requirements.**

## 12. Recommended testing strategy

| Layer | Tool | Scope |
| --- | --- | --- |
| Backend unit + e2e | **jest** (existing, 22 suites) | API, tenancy, RBAC/ABAC, auth, payments (C87), negative cross-tenant |
| Web UI / browser E2E | **Playwright** (proposed) | Login/auth (D-021/D-021-A per-role), RBAC dashboards, forms, buttons, screenshots/visual regression |
| Flutter UI / integration E2E | **Patrol** (proposed, version-gated) | Principal-app journeys: login, class management, **camera/photo workflows + permission dialogs**, navigation, form validation |
| Secrets | **Gitleaks** (proposed) | pre-commit (`--staged`) + CI (`git --redact`) |
| SAST | **Semgrep** (proposed) | NestJS + Next.js TS; unsafe patterns, injection, authz flaws |
| Methodology gate | **verification-before-completion** | No completion claim without fresh command evidence |

**Ordering:** backend jest (exists) → Gitleaks (cheapest, highest immediate value) → Playwright (web) → Semgrep (SAST) → Patrol (mobile, after Flutter-version decision).

## 13. Potential duplicate capabilities (avoid)

- **Maestro ∩ Patrol** — both do Android/iOS mobile E2E. **Pick Patrol** (Flutter widget-tree + state + native perms). Do **not** add Maestro unless a distinct black-box/cross-framework need appears.
- **Playwright ∩ backend supertest** — Playwright exercises the served UI (browser); supertest exercises handlers directly. **Complementary, not duplicates** — keep both (different layers).
- **Semgrep ∩ Gitleaks** — different concerns (code vulnerabilities vs committed secrets). **Both**, not duplicates.
- **Flutter `integration_test` ∩ Patrol** — Patrol *extends* `integration_test`; adopt Patrol instead of raw `integration_test` for native-interaction coverage.

## 14. Owner approvals required (none of these are done)

1. **Gitleaks** — install + add a pre-commit hook and a CI step (touches `.github/workflows/` + adds `.pre-commit-config.yaml`).
2. **Playwright** — install into `03_SOURCE_CODE/web` (`@playwright/test` + browsers) and add a web-E2E CI job.
3. **Semgrep** — install (WSL2/Docker for CI) + licence verification + add a SAST CI step.
4. **Patrol** — install + **decide the Flutter-version strategy**: (a) stay on Flutter 3.24.5 and pin **patrol ~3.14.x / patrol_cli 3.5.x**, or (b) **upgrade Flutter to 3.32+** to use current Patrol 4.x. This is an existing-dependency change → explicit approval.
5. **PATH change** — add `C:\flutter\bin` to PATH for Patrol/patrol_cli.
6. **CI changes** generally — editing `.github/workflows/` requires approval (task §5/§10).
7. **(Deferred) OpenAPI Generator** — approve adding `@nestjs/swagger` + an OpenAPI bootstrap to the backend **and** installing **Java**, before any client generation.
8. **GitHub remote** — repo currently has **no remote**; if CI/secrets-scanning on GitHub is desired, a remote + GitHub config must be set up (owner decision).

## 15. Final recommended toolchain

| Concern | Tool | Status |
| --- | --- | --- |
| Orchestration / delivery | **Hermes Agent v0.23.3** | active |
| Methodology | **Superpowers v7.0.2** (15 skills) | **installed + verified** |
| Secrets | **Gitleaks v8.30.1** | recommend — awaiting approval |
| Web E2E | **Playwright 1.65.1** | recommend — awaiting approval |
| SAST | **Semgrep (CE, via WSL2/Docker)** | recommend (verify licence) — awaiting approval |
| Flutter E2E | **Patrol (version-gated per Flutter decision)** | recommend — awaiting approval + Flutter-version call |
| API contract/client | **OpenAPI Generator 7.28.0** | **defer** (needs @nestjs/swagger + Java) |
| Mobile journey (extra) | Maestro | **not recommended** (duplicates Patrol) |

**Immediate, lowest-risk next step (on approval):** install **Gitleaks** and wire a pre-commit + CI secret scan — MIT, single Windows binary, zero runtime deps, and it directly protects the existing `.env` / Razorpay / Shiprocket / DB credentials in this repo.

---

## Verification & boundaries honoured

- **Superpowers** was **already installed (v7.0.2, enabled)** — verified (plugin list, manifest, 15 skills, native skill invocation, update mechanism) and **not reinstalled**.
- **No other tool was installed.** Patrol, Playwright, Maestro, Gitleaks, Semgrep, OpenAPI Generator were **evaluated only**, using current upstream documentation/releases (cited above).
- **No application source, schema, migration, prototype, or canonical knowledge file was modified.** No CI config changed. The four reconciliation reports remain **untracked and uncommitted**.
- **Phase 1 NOT started; authorization status unchanged.** No existing dependency upgraded.
