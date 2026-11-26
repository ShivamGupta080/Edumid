import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';

export interface AuditEntry {
  actorId?: string | null;
  action: string; // e.g. 'vendor.approve', 'role.grant', 'auth.password_change'
  target?: string | null;
  tenant?: string | null; // vendor/client scope snapshot
  meta?: Record<string, unknown>;
  requestId?: string | null;
}

/**
 * Append-only audit trail (PRS §17/§5.6, MR-6 pattern). Sensitive actions MUST
 * write here. The table has UPDATE/DELETE revoked — append-only by construction.
 */
@Injectable()
export class AuditService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async write(entry: AuditEntry): Promise<void> {
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta, request_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        entry.actorId ?? null,
        entry.action,
        entry.target ?? null,
        entry.tenant ?? null,
        entry.meta ? JSON.stringify(entry.meta) : null,
        entry.requestId ?? null,
      ],
    );
  }

  /** Read recent events (for the audit viewer screen; platform/super_admin only). */
  async recent(limit = 50): Promise<any[]> {
    const res = await this.pool.query(
      'SELECT id, actor_id, action, target, tenant, meta, created_at FROM audit_events ORDER BY id DESC LIMIT $1',
      [Math.min(limit, 200)],
    );
    return res.rows;
  }
}
