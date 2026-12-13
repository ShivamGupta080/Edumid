import { Body, Controller, Post, HttpCode, HttpStatus, Req } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { RequireScope } from '../../common/guards/permissions.decorator';

/**
 * M7 mobile offline-sync (PRS §15.3, C43/C68). Framework-independent contract:
 * the app collects records offline with a client-generated UUID + idempotency
 * key and pushes them here. Server derives tenant from the authenticated
 * identity (x-client-id / x-school-code are HINTS only, §15.1). A record is
 * accepted once per idempotency key; conflicts are FLAGGED for review and never
 * silently overwrite server data. Status model: Pending→Syncing→Synced/Failed.
 */
@Controller('sync')
export class SyncController {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Push a batch of offline-collected student records (idempotent upsert). */
  @Post('students')
  @HttpCode(HttpStatus.OK)
  @RequireScope('vendor')
  async pushStudents(@Req() req: any, @Body() body: SyncStudentsDto) {
    const user = req.user as AuthedUser;
    if (!user?.vendor) return { results: [], error: 'no_vendor_scope' };
    const clientHint = req.headers?.['x-client-id'] as string | undefined;
    const clientId = body.client_id ?? clientHint;
    const results: RecordResult[] = [];

    for (const rec of body.records ?? []) {
      if (!rec.client_uuid || !rec.idempotency_key || !rec.full_name) {
        results.push({ client_uuid: rec.client_uuid, status: 'Failed', reason: 'missing required fields' });
        continue;
      }
      try {
        // Resolve + enforce client access server-side (never trust the hint alone).
        const ok = await this.assertClient(user, clientId);
        if (!ok) { results.push({ client_uuid: rec.client_uuid, status: 'Failed', reason: 'client not accessible' }); continue; }

        // Idempotency: same key → return prior outcome (no duplicate row).
        const seen = await this.pool.query(
          `SELECT server_id, status FROM sync_receipts WHERE idempotency_key = $1`,
          [rec.idempotency_key],
        );
        if (seen.rows.length) {
          results.push({ client_uuid: rec.client_uuid, status: seen.rows[0].status, server_id: seen.rows[0].server_id, duplicate: true });
          continue;
        }

        // Conflict detection: an existing live student with same admission_no → flag, don't overwrite (C68).
        const conflict = await this.pool.query(
          `SELECT id FROM students WHERE client_id = $1 AND admission_no = $2 AND deleted_at IS NULL`,
          [clientId, rec.admission_no],
        );
        if (conflict.rows.length) {
          results.push({ client_uuid: rec.client_uuid, status: 'Conflict', server_id: conflict.rows[0].id, reason: 'admission_no already exists' });
          await this.pool.query(
            `INSERT INTO sync_receipts (idempotency_key, client_id, server_id, status) VALUES ($1,$2,$3,'Conflict')`,
            [rec.idempotency_key, clientId, conflict.rows[0].id],
          );
          continue;
        }

        const inserted = await this.pool.query(
          `INSERT INTO students (id, client_id, admission_no, roll_no, full_name, profile, custom_fields, user_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7, CASE WHEN EXISTS (SELECT 1 FROM users WHERE id = $1 AND deleted_at IS NULL) THEN $1 ELSE NULL END)
           RETURNING id`,
          [rec.client_uuid, clientId, rec.admission_no, rec.roll_no ?? null, rec.full_name,
           JSON.stringify(rec.profile ?? {}), JSON.stringify(rec.custom_fields ?? {})],
        );
        const serverId = inserted.rows[0].id;
        await this.pool.query(
          `INSERT INTO sync_receipts (idempotency_key, client_id, server_id, status) VALUES ($1,$2,$3,'Synced')`,
          [rec.idempotency_key, clientId, serverId],
        );
        results.push({ client_uuid: rec.client_uuid, status: 'Synced', server_id: serverId });
      } catch (e: any) {
        results.push({ client_uuid: rec.client_uuid, status: 'Failed', reason: e?.message ?? 'error' });
      }
    }
    return { results };
  }

  private async assertClient(user: AuthedUser, clientId?: string) {
    if (!clientId) return false;
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    return res.rowCount === 1;
  }
}

export interface SyncRecord {
  client_uuid: string;      // client-generated UUID (offline, per-record unique ID)
  idempotency_key: string;  // stable key → server accepts once
  admission_no?: string;
  roll_no?: number;
  full_name?: string;
  profile?: Record<string, unknown>;
  custom_fields?: Record<string, unknown>;
}
export interface SyncStudentsDto {
  client_id?: string;       // optional hint; server re-derives
  records?: SyncRecord[];
}
export interface RecordResult {
  client_uuid: string;
  status: 'Synced' | 'Conflict' | 'Failed' | 'Pending' | 'Syncing';
  server_id?: string;
  reason?: string;
  duplicate?: boolean;
}
