# EDUMID — M1 AUDIT-EVENT CATALOGUE

> M1 implementation specification · 21 Nov 2026 · **Planning only — no code.**
> Source: PRS §17 (audit_events: actor, role, action, entity, before, after, reason, ip), §5.6, C59, C87.

## 1. Model
`audit_events` is **append-only**: actor, role, action, entity, before, after, reason, ip, created_at.
Every sensitive action writes an event; nothing is edited or deleted from the log.

## 2. Event categories

| Category | Events (action → entity) | Why audited |
| --- | --- | --- |
| Identity | user.login, user.logout, user.mfa_enroll, user.mfa_fail, user.session_revoke, user.password_change, user.role_change | Security/session |
| Tenancy | client.transfer, client.create, client.suspend, vendor.approve, vendor.assign_role, role.grant | Scope/ownership |
| Students | student.create, student.edit, student.soft_delete, student.perm_delete, student.lock, student.correct | Data integrity, C6 |
| Photos | photo.match, photo.review, photo.erased, photo.derive_delete | Privacy, C33/C40 |
| Proofs | proof.send, proof.review, proof.approve, proof.reject | Approval chain, C36 |
| Orders | quote.accept, order.create, order.confirm, order.release | Pricing lock, C18 |
| Production | prod.release, prod.start, stage.update, qc.disposition, reprint.approve | C13/C31 |
| Delivery | dispatch.ready, courier.record, delivery.ack, distribution.ack | C26 |
| Finance | invoice.issue, payment.webhook, payment.success, payment.refund, payment.reversal, wallet.topup, wallet.adjust, commission.calc, settlement.approve, period.close | C87, C49, C80 |
| Complaints | complaint.create, complaint.assign, complaint.close, complaint.reopen | C37/C56 |
| Settings | system.settings, secrets.rotate, config.change | C59 |
| Admin | superadmin.grant, superadmin.revoke, account.suspend, account.deactivate | C62–C66 |

## 3. Guarantees
- **Append-only**: no update/delete on audit_events.
- **Immutable after write** (no back-dating).
- **Before/after** captured for state changes (where the PRS requires).
- **Audited retrieval** — access to the audit log is itself restricted and logged.
- Sensitive values never written in plaintext where the PRS forbids (e.g. Aadhaar, credentials).

## 4. Required for M1 (foundation)
- Identity, session, MFA, role-change, tenancy events are the M1 baseline (F4 increment).
- Finance/payment events are added when finance module builds (C87).
- **Invoice immutability (MR-6, C8):** `invoice.issue` is terminal — an issued invoice is never overwritten; a change is `credit_note.create` + re-invoice, both audited (see `01` design rules).

## 5. Non-finality
Catalogue proposal. No code is written; the exact event names are finalized in the M1 task.
