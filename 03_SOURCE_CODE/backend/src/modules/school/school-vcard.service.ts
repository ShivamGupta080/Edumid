import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { VCARD_DESIGNS } from './vcard-designs';

/**
 * School digital V-Card (PRS §15.3 / School Profile & V-Card builder).
 *
 * The school admin (Principal / Vice Principal / Super Principal / School
 * Owner) configures ONE school-level digital V-Card profile — branding
 * (name/tagline/contact), hero (logo/video), about (facilities), the
 * fee/payment extras, theme colour and the chosen template design. The
 * config is persisted as a client-scoped `vcard_profile` setting so the
 * PUBLIC student V-card page and the student app render from the school's
 * configured profile + design.
 *
 * Fee/payment fields are ALSO mirrored into the legacy `vcard_extras`
 * setting (the shape the existing public V-card page already reads), so
 * nothing downstream breaks.
 */
const PROFILE_KEY = 'vcard_profile';
const EXTRAS_KEY = 'vcard_extras';

@Injectable()
export class SchoolVcardService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** All selectable V-Card template designs (id/name/layout/shape/emoji/pal/pat1). */
  getDesigns(): Record<string, unknown>[] {
    return VCARD_DESIGNS as unknown as Record<string, unknown>[];
  }

  /** True when `tpl` is a known design id. */
  isValidDesign(tpl: unknown): boolean {
    if (typeof tpl !== 'string' || !tpl) return false;
    return VCARD_DESIGNS.some((d) => d.id === tpl);
  }

  private async readSetting(clientId: string, key: string): Promise<Record<string, unknown> | null> {
    const r = await this.pool.query(
      `SELECT value FROM settings
        WHERE scope = 'client'
          AND scope_id IS NOT DISTINCT FROM $1::uuid
          AND role_key IS NULL
          AND key = $2
        LIMIT 1`,
      [clientId, key],
    );
    const v = r.rows[0]?.value;
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  }

  private async upsertSetting(clientId: string, key: string, value: unknown, updatedBy: string) {
    await this.pool.query(
      `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
       VALUES ('client', $1, NULL, $2, $3::jsonb, $4)
       ON CONFLICT (scope, COALESCE(scope_id,'00000000-0000-0000-0000-000000000000'::uuid),
                    COALESCE(role_key,''), key)
       DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [clientId, key, JSON.stringify(value), updatedBy],
    );
  }

  /**
   * GET /school/vcard-profile — the school's current V-Card config. When the
   * school has not saved one yet, build a sensible default skeleton from the
   * `clients` row (name/logo/theme) + the legacy `vcard_extras` (fee fields).
   */
  async getProfile(clientId: string): Promise<Record<string, unknown>> {
    const saved = await this.readSetting(clientId, PROFILE_KEY);
    if (saved) return saved;

    const c = await this.pool.query(`SELECT * FROM clients WHERE id = $1`, [clientId]);
    const row = c.rows[0] ?? {};
    const extras = await this.readSetting(clientId, EXTRAS_KEY);
    const e = (extras ?? {}) as Record<string, unknown>;
    return {
      name: row.name ?? 'Institution',
      logoData: row.logo_url ?? row.logo ?? '',
      brandColor: row.primary_color ?? row.theme_color ?? '#00696e',
      upiId: e.upiId ?? '',
      feeAmount: e.feeAmount ?? '',
      feeQr: e.feeQr ?? '',
      paymentLink: e.paymentLink ?? '',
      youtube: e.youtube ?? '',
      heroVideo: e.heroVideo ?? '',
      tpl: '',
      vcardLocked: false,
      social: [['yt', 'YouTube', ''], ['ig', 'Instagram', ''], ['fb', 'Facebook', ''], ['wa', 'WhatsApp', ''], ['web', 'Website', '']],
      hours: [['Monday', ''], ['Tuesday', ''], ['Wednesday', ''], ['Thursday', ''], ['Friday', ''], ['Saturday', ''], ['Sunday', '']],
      facilities: [],
      gallery: [],
      photoGallery: [],
      stores: [],
      mapUrl: '',
    };
  }

  /**
   * PUT /school/vcard-profile — validate + save the full config and mirror the
   * fee/payment fields into `vcard_extras`. `vcardLocked` is set by the admin
   * on Save & Lock (unlock requires owner confirmation, enforced client-side).
   */
  async saveProfile(clientId: string, profile: Record<string, unknown>, updatedBy: string) {
    const name = String(profile.name ?? '').trim();
    if (!name) throw new Error('VCARD_NAME_REQUIRED');

    const tpl = profile.tpl ?? '';
    if (tpl && !this.isValidDesign(tpl)) throw new Error('VCARD_DESIGN_INVALID');

    await this.upsertSetting(clientId, PROFILE_KEY, profile, updatedBy);

    // Back-compat: keep the legacy vcard_extras (fee QR / UPI / amount / link /
    // hero video / YouTube) in sync so the existing public V-card page keeps
    // reading its current shape.
    await this.upsertSetting(
      clientId,
      EXTRAS_KEY,
      {
        upiId: profile.upiId ?? '',
        feeAmount: profile.feeAmount ?? '',
        feeQr: profile.feeQr ?? '',
        paymentLink: profile.paymentLink ?? '',
        youtube: profile.youtube ?? '',
        heroVideo: profile.heroVideo ?? '',
      },
      updatedBy,
    );

    return { ...profile, name };
  }

  // ─── Share Web App Link (the Quick Action `share`) ────────────────────────
  private static readonly SHARE_KEY = 'share_link';

  /** The live public web-app base the share link points to. */
  private webBase(): string {
    return (process.env.WEB_APP_URL ||
      'https://edumid-flutter-web-production.up.railway.app').replace(/\/$/, '');
  }

  /**
   * GET /school/share-link — the school's public share link. Defaults to the
   * live web app + this campus id; expiry is persisted in `share_link`.
   * `expiresAt` is computed from `mintedAt + expiryDays` when expiry is on.
   */
  async getShareLink(clientId: string): Promise<Record<string, unknown>> {
    const saved = await this.readSetting(clientId, SchoolVcardService.SHARE_KEY);
    const s = (saved ?? {}) as Record<string, unknown>;
    const url = String(s.url || `${this.webBase()}/?s=${clientId}`);
    const expiryDays = Number(s.expiryDays || 7);
    const expiryEnabled = Boolean(s.expiryEnabled);
    let expiresAt: string | null = null;
    if (expiryEnabled) {
      const minted = s.mintedAt ? new Date(String(s.mintedAt)) : new Date();
      expiresAt = new Date(minted.getTime() + expiryDays * 86400000).toISOString();
    }
    return { url, expiryDays, expiryEnabled, expiresAt };
  }

  /**
   * PUT /school/share-link — persist the share-link settings (expiry). The
   * URL itself is minted once and kept stable so the link stays valid.
   */
  async saveShareLink(
    clientId: string,
    body: Record<string, unknown>,
    updatedBy: string,
  ) {
    const expiryEnabled = Boolean(body.expiryEnabled);
    // `body.expiryDays == null` — strict: only absent/null/undefined falls back
    // to 7; a literal 0 must reach the 1–365 validation and be rejected
    // (0 is not a valid expiry, it must not be coerced to the 7-day default).
    let expiryDays = body.expiryDays == null ? 7 : Number(body.expiryDays);
    if (!Number.isFinite(expiryDays) || expiryDays < 1 || expiryDays > 365) {
      throw new Error('SHARE_EXPIRY_INVALID');
    }
    expiryDays = Math.round(expiryDays);
    const saved = await this.readSetting(clientId, SchoolVcardService.SHARE_KEY);
    const s = (saved ?? {}) as Record<string, unknown>;
    const mintedAt = s.mintedAt || new Date().toISOString();
    const url = String(s.url || `${this.webBase()}/?s=${clientId}`);
    await this.upsertSetting(
      clientId,
      SchoolVcardService.SHARE_KEY,
      { url, expiryDays, expiryEnabled, mintedAt },
      updatedBy,
    );
    return this.getShareLink(clientId);
  }
}
