# EDUMID — DEPLOYMENT STRATEGY

> Phase 0 deliverable · 21 Nov 2026 · Source: PRS §2.4 (technology), §3.9 (C58 backup/DR), §8.1 (phase acceptance), §24 (dependencies).
> Hosting is partly confirmed (Hostinger KVM2 VPS + Cloudflare) — see open items.

## 1. Environments

| Environment | Purpose | Notes |
| --- | --- | --- |
| Dev | Local agent development | One per developer; synthetic data only |
| Staging | Integration + UAT | Mirrors prod config; real-ish but synthetic data |
| Production | Live | Real data; strict access; audit |

## 2. Technology stack (confirmed / open — from PRS §2.4)

| Layer | Choice | Status |
| --- | --- | --- |
| Public frontend | Next.js 15, React, Tailwind, Fabric.js 6 | Confirmed |
| Backend | Node.js + NestJS | Confirmed |
| Database | PostgreSQL / MongoDB / hybrid | **Open — owner approval (C4)** |
| Mobile | Flutter / Kotlin / React Native | **Open — owner approval (C5)** |
| Queue | Redis + BullMQ | Approved (C20) |
| File storage | AWS S3 or DigitalOcean Spaces, private by default, signed URLs | Confirmed |
| PDF | Puppeteer cluster (16 workers) + PDF-lib, async render jobs | Confirmed |
| AI | InsightFace buffalo_l; Rembg u2net/u2net_human with failover; self-hosted | Confirmed |
| Payments | Razorpay, server-verified webhooks | Confirmed |
| Messaging | WhatsApp Business API, SMTP/SendGrid/SES, Twilio/MSG91, FCM | Credentials from client (open) |
| Hosting | Hostinger KVM2 VPS, Cloudflare | Confirmed |
| Logging/monitoring | To be defined in M9 | Open |

## 3. CI/CD
- Git repo is the single source of truth (baseline committed).
- CI runs on every push: lint, unit tests, integration tests, security scan.
- Milestone branches → staging deploy → UAT → production release.
- Migration strategy: versioned migrations, forward-only, with rollback plan; no destructive change without approval (AGENTS.md).
- Secrets never in repo; injected via CI/secret manager.

## 4. Backups and disaster recovery (C58)
- Full backup daily; incremental more often.
- **RPO max 15 minutes; RTO within 4 hours.**
- Retention: daily 30 days, monthly 12 months.
- Encrypted, off-site, separate location/account. Restore tests monthly.
- Covers database, student photos, PDFs, designs, production records.
- Backup access restricted + audited.
- **Open:** developer validates feasibility + cost before building (PRS §6).

## 5. Monitoring and operations
- Health checks for API, queue, workers, PDF cluster.
- Alert on: queue depth, worker failures, payment webhook failures, PDF job failures, disk/backup status.
- Audit log shipping; no real sensitive data in logs.

## 6. Rollout
- Phase 1 milestones shipped to staging first; production release at M9.
- Rollout order (PRS §7.2): identity → data → photos/design/proofs → order/production → finance → mobile → public → hardening.
- Client dependency list (PRS §24): VPS/domains + SSL before integration tests; Play Store account; Razorpay keys; WhatsApp credentials; courier details; brand assets; 4K reference screencast.

## 7. Open items (PRS §6)
- Backup feasibility/cost (C58) — developer to propose.
- Hosting partly confirmed; final capacity sizing tied to performance benchmark (C21).
- Mobile distribution (Play Store listing, APK) — needs Play Store account from SHRI ENTERPRISES.
- No deployment decision is finalized before its §6 gate passes.
