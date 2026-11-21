# EDUMID — AGENT PLAN

> Phase 0 deliverable · 21 Nov 2026 · Maps modules/workstreams to the 10 EdumID agents. Coordinator + specialists; specialists on demand.
> Model (per the shared chat): 1 coordinator + 1 coder + 1 reviewer at a time; specialists when their work begins.

## Agent roster

| Agent | Code | Primary responsibility | Phase |
| --- | --- | --- | --- |
| Chief Architect / Coordinator | EDUMID-ORCHESTRATOR | Planning, delegation, dependency tracking, review, preventing conflicts | All |
| System Architect | EDUMID-ARCHITECT | System architecture, APIs, DB schema, security architecture, infra decisions | Phase 0–1 |
| Backend Engineer | EDUMID-BACKEND | API, DB, business logic, auth, permissions, order processing, integrations | Phase 1 |
| Web Developer | EDUMID-WEB | Vendor portal, admin, principal/teacher/staff dashboards, printing UI, public site | Phase 1 |
| Mobile App Developer | EDUMID-MOBILE | Android/iOS, data collection, photo capture, attendance, field ops | Phase 1 (M7) |
| AI Photo Specialist | EDUMID-AI-PHOTO | Photo crop, background removal, face detection, enhancement, AI queue, review | Phase 1 (M4) |
| QA / Testing Engineer | EDUMID-QA | Test workflows, bugs, security tests, regression, acceptance criteria | All |
| Security Engineer | EDUMID-SECURITY | RBAC, data isolation, API security, audit logs, permissions, privacy | All |
| DevOps Engineer | EDUMID-DEVOPS | Hosting, deployment, Docker, CI/CD, backups, monitoring, performance | Phase 1 (M9) |
| UI/UX Designer | EDUMID-DESIGN | Design system, dashboards, mobile flows, usability, production UI | Phase 1 (M4) |

## Module / workstream → agent ownership

| Module / workstream | Lead agent | Supporting agents | Phase | Notes |
| --- | --- | --- | --- | --- |
| Governance & planning | ORCHESTRATOR | — | 0–1 | Gate tracking, backlog, reviews |
| System architecture | ARCHITECT | SECURITY, BACKEND | 0–1 | ADRs; DB/mobile proposals (pending owner) |
| Identity & tenancy | BACKEND | SECURITY, QA | M2 | Sign-up, roles, MFA, sessions, scoping |
| Clients, projects, students | BACKEND | WEB, QA | M3 | Import, locking, soft delete |
| Photos & AI pipeline | AI-PHOTO | BACKEND, QA | M4 | Match, crop, queue, Needs Review |
| Design, templates, proofs | DESIGN | WEB, BACKEND | M4 | Fabric.js designer, proof workflow |
| Quotes, Print Orders | BACKEND | WEB, QA | M5 | Quote→Order separation |
| Production, QC, dispatch | BACKEND | QA, SECURITY | M5 | PM-only start, QC disposition |
| Finance, invoices, payments | BACKEND | SECURITY, QA | M6 | GST (CA-validated), webhooks, settlement |
| Complaints, tasks, notifications | BACKEND | WEB, QA | M6 | SLA, 14 categories |
| Mobile app | MOBILE | SECURITY, BACKEND | M7 | Offline, rooted-device, student ID |
| Public eCommerce | WEB | BACKEND, DESIGN | M8 | Catalogue, checkout, retail subsidiary |
| Print engine & scale | BACKEND | DEVOPS, QA | M8 | PDF pipeline, 50k benchmark |
| Security & privacy | SECURITY | BACKEND, QA | All | RBAC, isolation, audit, testing |
| Testing & QA | QA | All agents | All | Unit→E2E, acceptance, regression |
| Deployment, backups, CI/CD | DEVOPS | BACKEND, SECURITY | M9 | RPO/RTO, monitoring, hardening |
| UI/UX system | DESIGN | WEB, MOBILE | All | Design standards, tokens, flows |

## Recommended operating model
- **Phase 0 close-out:** ORCHESTRATOR (audit + gate tracking) with ARCHITECT (already produced architecture deliverables).
- **Phase 1 M1–M3:** ORCHESTRATOR + BACKEND (coder) + SECURITY or QA (reviewer). One coding agent at a time to avoid conflicts.
- **M4 (design/photos):** bring DESIGN + AI-PHOTO in.
- **M7 (mobile):** bring MOBILE in — after framework approval (D-002).
- **M9 (launch):** bring DEVOPS in — after backup feasibility (D-004).
- **Review discipline:** every task reviewed by a different agent than the coder; QA owns acceptance; SECURITY owns the security gate.
