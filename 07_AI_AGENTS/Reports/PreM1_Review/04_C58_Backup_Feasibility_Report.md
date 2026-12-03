# EDUMID — PRE-M1 C58 BACKUP FEASIBILITY REPORT

> Independent review · 22 Nov 2026 · **Feasibility assessment — NOT a claim of achievement.**
> Source: PRS C58 (final approved rule), §3.9 developers-must, §13 deployment draft.
> **Do not claim RPO 15 min / RTO 4 h are achievable without evidence — this is an assessment, not proof.**

## 1. C58 exact rule (verbatim)
> "Full backup daily, incremental backups more often. **RPO maximum 15 minutes; RTO within 4 hours.**
> Daily backups kept 30 days, monthly backups 12 months. Backups are **encrypted, off-site and in a separate
> location or account**. Restore tests **monthly**. The plan covers the database, student photos, PDFs,
> designs and production records. Backup access is restricted and audited. **The developer validates
> feasibility and cost before building.**"

## 2. Scope
Database (PostgreSQL), student photos, PDFs, designs, production records. Target: RPO 15 min, RTO 4 h.

## 3. Self-hosted vs managed comparison

| Dimension | Self-hosted (single KVM2 VPS + off-site) | Managed (e.g. Cloud SQL / Neon / RDS) |
| --- | --- | --- |
| **PITR (point-in-time recovery)** | Requires WAL archiving + `pg_basebackup`/`pgBackRest`; RPO 15 min needs WAL shipping every ~5–15 min or a replica | Built-in (PITR to a chosen timestamp) with continuous backups; RPO typically ≤5 min |
| **RPO 15 min feasibility** | Achievable with frequent WAL archiving, but depends on the disk/network; **unverified on this VPS** | Generally met by managed continuous backup; **verify the plan's advertised RPO** |
| **RTO 4 h feasibility** | Restore = reinstall + restore base + replay WAL; on a single VPS this is plausible but **untested**; a cold start + large photo/PDF restore can exceed 4 h | Managed restore is fast for the DB, but photos/PDFs still restore from object storage |
| **Encryption** | Backups encrypted with a key outside the backup account (C58) | Managed backups encrypted at rest by the provider; verify key control (C58 wants a separate location/account) |
| **Backup isolation** | Must manually ensure a separate location/account (C58) — e.g. off-site object storage with distinct credentials | Provider handles isolation; but C58's "separate account" needs a separate cloud account, not just a bucket |
| **Restore testing** | Monthly restore test is fully under our control | Monthly restore test is still our responsibility (must script it) |
| **Cost** | VPS disk + off-site storage; low absolute but the VPS must handle backup I/O | Per-GB + per-instance; can exceed VPS cost at 50k records / large photo volume |
| **Ops burden** | High — WAL archiving, rotation, retention (30 d daily / 12 m monthly), test scripts, alerting | Low for DB; photos/PDFs still need object-storage backup management |
| **Operational risk** | A single-VPS failure takes the app AND its backups' source; off-site copy is the only protection | Provider outage/region risk; lock-in; data-residency considerations |

## 4. Feasibility assessment (evidence-based — NOT a claim)

| C58 requirement | Status | Evidence / risk |
| --- | --- | --- |
| RPO ≤ 15 min | **UNVERIFIED** | No backup run or WAL test exists (zero code). Needs a developer feasibility study with measured WAL archiving cadence and a PITR drill. |
| RTO ≤ 4 h | **UNVERIFIED** | No restore test exists. RTO depends on DB size + photo/PDF volume; on a single VPS a full restore of photos/PDFs + WAL replay may exceed 4 h. Needs a measured restore drill. |
| Daily full + frequent incremental | **NOT STARTED** | No backup job exists. Plan only. |
| Retention 30 d daily / 12 m monthly | **PLANNED** | Defined in the rule; not implemented. |
| Encrypted, off-site, separate location/account | **PLANNED** | Must be designed (separate cloud account, keys outside backup account). |
| Monthly restore test | **PLANNED** | Must be a scheduled, audited drill. |
| Covers DB + photos + PDFs + designs + production records | **PLANNED** | Scope defined; storage layout for photos/PDFs must support incremental backup. |
| Backup access restricted + audited | **PLANNED** | Maps to the audit catalogue (backup access events). |

## 5. Recommendation (proposed — NOT a decision)
- **Run a developer feasibility study first** (C58 explicitly requires it) with a measured PITR drill and a
  restore-time test on the target VPS/hardware before claiming the targets.
- **Strong lean toward managed PostgreSQL PITR** for the database RPO 15 min / RTO 4 h, **plus** off-site
  object storage for photos/PDFs/designs with lifecycle retention — because a single-VPS self-hosted
  restore cannot guarantee RTO 4 h at large photo volume, and C58's "separate location or account" is
  naturally satisfied by managed + distinct cloud account.
- **Do NOT claim the targets are met.** Record them as **unverified pending the feasibility study + drill**.

## 6. Open items (not decisions)
- VPS disk sizing + backup I/O headroom (hosting is partly confirmed — Hostinger KVM2 VPS + Cloudflare).
- Data volume estimate at 50,000 records (C21 benchmark interacts with backup size).
- PITR drill schedule before M1 deployment design is finalized.

## 7. Non-finality
Assessment only. C58 is not marked approved/achieved; targets remain unverified until a feasibility study
with a measured drill. No code was written.

## 8. Owner ruling — C58 RULED (03 Dec 2026)

**Run the developer feasibility study with a measured PITR + restore drill FIRST**, then decide
managed-PITR vs self-hosted from the measured results (the report leans managed for the DB + off-site object
storage for photos/PDFs/designs, but the choice is deferred to the drill outcome). RPO 15 min / RTO 4 h remain
**UNVERIFIED** until the drill is run and measured — do not claim the targets before evidence.

## 9. Measured feasibility drill — RUN (03 Dec 2026)

Developer feasibility study executed on the dev host (PostgreSQL 16.16, portable cluster, Windows 11) using a
dedicated scratch cluster (port 5499, separate from the e2e `data` cluster on 5433). Measured:

| Measurement | Result | Notes |
|---|---|---|
| WAL archiving (`archive_mode=on`, `archive_command`) | **WORKS** | Segments 1–5 archived correctly (16 MiB each) within seconds of segment switch |
| Base backup (`pg_basebackup -Fp -X none`) | **10.6 s** | ~32 MiB DB; full-dir copy, no WAL bundled (canonical archive+restore scenario) |
| PITR restore to a timestamp (`recovery_target_time`) | **WORKS, exact** | Restored to T1: 150/151 rows (marker at T2>T1 correctly excluded), pre-backup 100, post-backup 50, promoted (`pg_is_in_recovery()=f`) |
| RTO (time to accept connections, WAL local) | **573 ms** | Sub-second; dominated by base-dir copy (3.8 s) + replay |
| RPO (commit → WAL archived) | **seconds** | Segment 4 containing a 22:20:23 commit archived the same minute → well under the 15 min target |

**Finding — restore_command archive-fetch is fragile on this Windows host (same class as B4):**
the postgres child process mangled the WAL filename requested via `cmd`/`copy`/`xcopy`
(`00000010000000000000003` instead of `000000010000000000000003`), so the archive-fetch restore path failed
("could not locate required checkpoint record"). Replaying locally pre-seeded WAL succeeded (573 ms RTO, exact
consistency), so the **replay-to-timestamp mechanism is sound; the archive-fetch invocation is the weak link**.

**Decision input for the owner:** the measured drill supports the report's **managed PostgreSQL PITR** lean —
managed PITR avoids the fragile self-hosted `restore_command` fetch entirely (provider-side continuous backups,
RPO ≤5 min) and is far safer on this host. If self-hosted PITR is chosen, a robust `restore_command` (a helper
script/batch using PowerShell `Copy-Item`, verified against the archive path in the postgres child context) is
required, and the drill must be re-run to validate it. RPO 15 min / RTO 4 h targets are now **partially verified**
(WAL archiving + replay measured; the archive-fetch path remains the unproven segment). Monthly restore test
remains a scheduled, audited drill (C58 §6).

Drill artifact cluster (`c58-drill/`) was torn down after measurement; results retained here.
