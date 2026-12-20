import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';

export type SettingsScope = 'platform' | 'vendor' | 'client' | 'role';

/**
 * Custom settings store (C23 / per-tenant config). A setting is a key-value pair
 * namespaced by scope:
 *   platform → global (scope_id NULL)            — Super Admin / Admin only
 *   vendor   → one vendor (scope_id = vendor_id) — that vendor's admins
 *   client   → one campus (scope_id = client_id) — that campus's admins
 *   role     → a role override (role_key set)    — admins of the owning scope
 *
 * A role-scoped platform setting is `scope='platform', role_key='vice_principal'`
 * e.g. default campus theme. A role-scoped client setting is
 * `scope='client', scope_id=<campus>, role_key='school_coordinator'`.
 * Upsert on (scope, scope_id, role_key, key); last-writer-wins per key.
 */
@Injectable()
export class SettingsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Read settings for a scope, optionally filtered by role. */
  async list(
    scope: SettingsScope,
    scopeId: string | null,
    roleKey?: string | null,
  ): Promise<{ key: string; value: unknown; role_key: string | null; scope: string }[]> {
    const res = await this.pool.query(
      `SELECT key, value, role_key, scope FROM settings
        WHERE scope = $1
          AND scope_id IS NOT DISTINCT FROM $2::uuid
          AND ($3::text IS NULL OR role_key = $3::text)
        ORDER BY key`,
      [scope, scopeId, roleKey ?? null],
    );
    return res.rows;
  }

  /**
   * Upsert one setting. `scopeId` is null for platform scope. Empty-not-leak:
   * reading another tenant's settings is prevented by scope_id + RLS.
   */
  async put(params: {
    scope: SettingsScope;
    scopeId: string | null;
    roleKey: string | null;
    key: string;
    value: unknown;
    updatedBy: string;
  }): Promise<{ key: string; value: unknown }> {
    const { scope, scopeId, roleKey, key, value, updatedBy } = params;
    const res = await this.pool.query(
      `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
       VALUES ($1, $2::uuid, $3, $4, $5::jsonb, $6)
       ON CONFLICT (scope, COALESCE(scope_id,'00000000-0000-0000-0000-000000000000'::uuid),
                    COALESCE(role_key,''), key)
       DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by,
                     updated_at = now()
       RETURNING key, value`,
      [scope, scopeId, roleKey, key, JSON.stringify(value), updatedBy],
    );
    return { key: res.rows[0].key, value: res.rows[0].value };
  }
}

// ───────── P1-3 §20.8 / D8 — parent/student settings + photo approval gate ─────────
export const D8_SETTINGS = {
  parentPhotoUpload: 'parents.photo_upload',
  parentCorrection: 'parents.correction',
  studentPhotoUpload: 'students.photo_upload',
  studentCorrection: 'students.correction',
} as const;

/**
 * Owner-recorded DEFAULT: ON (C23/C29 + D6=A). A parent/student self-service
 * channel is enabled unless the Principal explicitly turns it off. Stored in the
 * existing `settings` table as a client-scoped row: value = {enabled:true|false}.
 * These are pure helpers (take a pool) so callers avoid SettingsService DI/module
 * coupling — no constructor change, no spec ripple.
 */
export async function clientSettingEnabled(pool: Pool, clientId: string, key: string, defaultValue = true): Promise<boolean> {
  const r = await pool.query(
    `SELECT value FROM settings WHERE scope='client' AND scope_id=$1 AND role_key IS NULL AND key=$2 LIMIT 1`,
    [clientId, key],
  );
  const v = r.rows[0]?.value;
  return typeof v === 'object' && v !== null && v.enabled === false ? false : defaultValue;
}

/** Principal toggles one D8 channel for their school (client scope, role_key NULL). */
export async function upsertClientSetting(pool: Pool, clientId: string, key: string, value: { enabled: boolean }, updatedBy: string | null) {
  const r = await pool.query(
    `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
     VALUES ('client', $1, NULL, $2, $3::jsonb, $4)
     ON CONFLICT (scope, COALESCE(scope_id,'00000000-0000-0000-0000-000000000000'::uuid),
                  COALESCE(role_key,''), key)
     DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
     RETURNING key, value`,
    [clientId, key, JSON.stringify(value), updatedBy],
  );
  return r.rows[0];
}

/**
 * Platform-scoped (global) setting read, DEFAULT OFF. A platform setting is
 * scope='platform', scope_id NULL, role_key NULL. If no row exists (or the row
 * is not `enabled:true`), the helper returns `defaultValue` (false for the
 * live-location kill switch). Pure helper (takes a pool) — no DI ripple.
 */
export async function platformSettingEnabled(pool: Pool, key: string, defaultValue = false): Promise<boolean> {
  const r = await pool.query(
    `SELECT value FROM settings WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key=$1 LIMIT 1`,
    [key],
  );
  const v = r.rows[0]?.value;
  return typeof v === 'object' && v !== null && v.enabled === true ? true : defaultValue;
}

/**
 * Platform-scoped (global) INTEGER setting read. The value is stored as JSON
 * `{"days": 7}` — the numeric key is `days`. Returns `defaultValue` when no row
 * exists, the value is not an object, or `days` is not a finite number. Used by
 * the transport location-retention (prune) helper — never hardcode retention.
 */
export async function platformSettingInt(pool: Pool, key: string, field: string, defaultValue: number): Promise<number> {
  const r = await pool.query(
    `SELECT value FROM settings WHERE scope='platform' AND scope_id IS NULL AND role_key IS NULL AND key=$1 LIMIT 1`,
    [key],
  );
  const v = r.rows[0]?.value;
  const n = typeof v === 'object' && v !== null ? Number(v[field]) : NaN;
  return Number.isFinite(n) ? n : defaultValue;
}
