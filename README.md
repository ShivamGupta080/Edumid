# EDUMID — Hermes Agent Development Workspace

This workspace is the single central workspace for developing the **EdumID** platform — a
school ID-card, student-data, AI-photo-processing, printing, production, delivery and
school-operations platform.

## Start here
1. Read [`AGENTS.md`](AGENTS.md) — global development instructions for every coding agent.
2. Read [`.hermes.md`](.hermes.md) — project context loaded into Hermes sessions.
3. Read `00_MASTER_KNOWLEDGE/00_PROJECT_OVERVIEW.md` and `00_MASTER_KNOWLEDGE/02_APPROVED_DECISIONS.md`.

## Layout
| Folder | Purpose |
|---|---|
| `00_MASTER_KNOWLEDGE/` | Authoritative PRS, decisions, rules, permissions, workflows, standards |
| `01_PRODUCT/` | Per-module product docs (vendor portal, school portal, ID cards, printing, …) |
| `02_DESIGN/` | Brand, UI references, wireframes, design system, mobile design |
| `03_SOURCE_CODE/` | backend / web / mobile / ai-photo / shared / documentation |
| `04_DATABASE/` | schema, migrations, indexes, seed data, data dictionary |
| `05_TESTING/` | test plans, cases, security/performance tests, bug reports |
| `06_DEPLOYMENT/` | hosting, Docker, backup, CI/CD, monitoring |
| `07_AI_AGENTS/` | Agent instructions, tasks, reports, decisions, daily commands, status |
| `08_ASSETS/` | ID-card templates, sample photos, backgrounds, icons, product images |

## The agent team
Coordinator: **EDUMID-ORCHESTRATOR**. Specialists: ARCHITECT, BACKEND, WEB, MOBILE,
AI-PHOTO, DESIGN, QA, SECURITY, DEVOPS. Each has an instruction file in
`07_AI_AGENTS/Agent_Instructions/`.

## First run
See `07_AI_AGENTS/Tasks/00_ORCHESTRATOR_FIRST_INITIALIZATION_PROMPT.md`.

## Important
Do **not** put real student photos, Aadhaar data, parent phone numbers, financial
credentials, production passwords or real school datasets into this workspace or any
agent knowledge base. Use synthetic/test data during development.
