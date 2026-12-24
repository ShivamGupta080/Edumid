import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * VENDOR-SIDE Form settings (sub-vendor console screen 10 "Form settings",
 * `02_DESIGN/Web_Console/sub_vendor_console_v2.html` — SV_PROTO
 * "Vendor-FormSettings", the field table at the screen's `<section class="card">`:
 * 11 rows, columns Field / Show / Required / Teacher can edit, header actions
 * `Reset to defaults` + `Save changes`, footer `Add custom field`
 * ("Text, number, date or dropdown") and the aside note "Changes apply to new
 * entries. Classes already verified and locked need a change request.").
 *
 * PORTED (additive) from `D:/EDUMID/.../modules/clients/form-settings.service.ts`.
 * It is deliberately SEPARATE from this repo's `FormSettingsService`
 * (`./form-settings.service.ts`), which is a different design (entity docs:
 * students/teachers/staff) used by bulk-import/design — the two must not clash,
 * hence the `Vendor*` class name and file name.
 *
 * STORAGE — real, not fake: the schema has a per-client settings row
 * (`form_settings`, `UNIQUE (client_id)`), so every route here does a REAL
 * upsert. The document lives at `form_settings.settings.fields.student`; every
 * other key in the same JSONB (`fields.teacher`, `fields.staff`,
 * `vcard_profile`, …) is PRESERVED — the upsert merges into `settings.fields`
 * and never replaces the whole `settings` object.
 *
 * TENANCY (BR-004 / C59 / C-1): the caller's verified `vendor` claim is the
 * only tenant source — never a body/query field. A client is addressable when
 * this vendor OWNS it (`clients.owner_vendor_id`) or SERVICES it
 * (`clients.servicing_vendor_id`, C53). Any other client id → 404
 * (empty-not-leak, no id oracle). D-93/D-94: a caller carrying a `client`
 * claim is school-side, so it is refused with 403 BEFORE any query.
 */
export const FORM_FIELD_TYPES = ['text', 'number', 'date', 'dropdown', 'photo'] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export interface FormField {
  key: string;
  label: string;
  type: FormFieldType;
  show: boolean;
  required: boolean;
  /** Prototype-protected rows (admission number): toggles cannot be changed. */
  locked: boolean;
  teacherEditable: boolean;
  /** Prototype "Custom" chip (a field the school added, not a fixed column). */
  custom: boolean;
  /** Prototype "Sensitive" chip (Aadhaar): never exposed to teachers/staff. */
  sensitive: boolean;
  hint: string | null;
  options: string[];
  order: number;
}

/** Input shape accepted by PATCH (all optional — only toggles matter for built-ins). */
export interface FormFieldInput {
  key: string;
  label?: string;
  type?: string;
  show?: boolean;
  required?: boolean;
  teacherEditable?: boolean;
  options?: string[];
  /** Accepted and ignored: `locked`/`custom`/`sensitive` are server-owned. */
  order?: number;
}

type DefaultField = Omit<FormField, 'order'>;

/**
 * The prototype's 11 rows, verbatim (sub_vendor_console_v2.html SV_PROTO
 * "Vendor-FormSettings"). Toggle states are the prototype's rendered state:
 *   Admission number — Show ON + Required ON locked, Teacher edit OFF ("Protected")
 *   Student name / Roll number / Date of birth / Blood group / Parent mobile — ON/ON/ON
 *   Class and section — ON/ON/OFF
 *   Address — ON / Required OFF / ON
 *   Aadhaar number — OFF/OFF/OFF + "Sensitive" ("Never shown to teachers or staff")
 *   House — ON / Required OFF / ON + "Custom" (dropdown Tagore, Raman, Bose, Kalam)
 *   Bus route — ON / Required OFF / ON + "Custom" (text, shown on the card back)
 * There is NO photo row in the prototype's Form settings table, so none is
 * invented here; `photo` is accepted only as a type for a custom field.
 */
export const PROTOTYPE_FORM_FIELDS: DefaultField[] = [
  { key: 'admissionNo', label: 'Admission number', type: 'text', show: true, required: true, locked: true, teacherEditable: false, custom: false, sensitive: false, hint: 'Unique in the school', options: [] },
  { key: 'name', label: 'Student name', type: 'text', show: true, required: true, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: [] },
  { key: 'classSection', label: 'Class and section', type: 'text', show: true, required: true, locked: false, teacherEditable: false, custom: false, sensitive: false, hint: null, options: [] },
  { key: 'rollNo', label: 'Roll number', type: 'text', show: true, required: true, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: [] },
  { key: 'dob', label: 'Date of birth', type: 'date', show: true, required: true, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: [] },
  { key: 'bloodGroup', label: 'Blood group', type: 'dropdown', show: true, required: true, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] },
  { key: 'parentMobile', label: 'Parent mobile', type: 'text', show: true, required: true, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: [] },
  { key: 'address', label: 'Address', type: 'text', show: true, required: false, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: [] },
  { key: 'aadhaar', label: 'Aadhaar number', type: 'text', show: false, required: false, locked: false, teacherEditable: false, custom: false, sensitive: true, hint: 'Never shown to teachers or staff', options: [] },
  { key: 'house', label: 'House', type: 'dropdown', show: true, required: false, locked: false, teacherEditable: true, custom: true, sensitive: false, hint: 'Dropdown · Tagore, Raman, Bose, Kalam', options: ['Tagore', 'Raman', 'Bose', 'Kalam'] },
  { key: 'busRoute', label: 'Bus route', type: 'text', show: true, required: false, locked: false, teacherEditable: true, custom: true, sensitive: false, hint: 'Text · shown on the card back', options: [] },
];

/**
 * HINT TRUTH — the prototype's own sub-line under each field's label. Only FOUR
 * of the eleven rows carry a sub-line; the other seven render the label alone,
 * so their `hint` is `null` and a client must render NOTHING for them:
 *   Admission number → "Unique in the school"
 *   Aadhaar number   → "Never shown to teachers or staff"
 *   House            → "Dropdown · Tagore, Raman, Bose, Kalam"
 *   Bus route        → "Text · shown on the card back"
 * Derived from PROTOTYPE_FORM_FIELDS (one source, no drift) and exported so the
 * specs can pin the exact strings.
 */
export const PROTOTYPE_FORM_HINTS: Readonly<Record<string, string | null>> = Object.freeze(
  Object.fromEntries(PROTOTYPE_FORM_FIELDS.map((f) => [f.key, f.hint])),
);

/** The prototype's own custom-row hint pattern: "Dropdown · a, b" / "Text · …". */
const CUSTOM_FIELD_TYPE_LABEL: Readonly<Record<FormFieldType, string>> = Object.freeze({
  text: 'Text',
  number: 'Number',
  date: 'Date',
  dropdown: 'Dropdown',
  photo: 'Photo',
});

/**
 * Hint for a school-added custom field, in the prototype's own shape (its custom
 * rows read "Dropdown · Tagore, Raman, Bose, Kalam" and "Text · shown on the card
 * back"). Without this the row would be served with `hint: null` and the console
 * would print a fabricated `Text · key <key>` — a string the prototype never
 * shows. Mirrors the console's own draft hint, so the text stays the same before
 * and after Save.
 */
export function customFieldHint(type: FormFieldType, options: string[]): string {
  return type === 'dropdown'
    ? `Dropdown · ${options.join(', ')}`
    : `${CUSTOM_FIELD_TYPE_LABEL[type]} · added by you`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY_RE = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;
const STORAGE_PATH = 'form_settings.settings.fields.student';

@Injectable()
export class VendorFormSettingsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** GET /clients/:clientId/form-settings — the effective field doc. */
  async get(user: AuthedUser, clientId: string) {
    const client = await this.authorise(user, clientId);
    const stored = await this.loadStored(clientId);
    const fields = stored.doc ? this.normalise(stored.doc) : this.prototypeDefaults();
    return {
      data: {
        clientId,
        clientName: client.name,
        schoolCode: client.school_code,
        source: stored.doc ? ('stored' as const) : ('prototype-defaults' as const),
        updatedAt: stored.updatedAt,
        fields,
        counts: countFields(fields),
      },
      meta: {
        storage: STORAGE_PATH,
        prototype: 'sub_vendor_console_v2.html · Vendor-FormSettings (screen 10)',
        ...(stored.doc
          ? {}
          : { reason: 'No form settings saved for this school yet — the prototype default field set is being served (not invented data). Reset or Save writes it.' }),
      },
    };
  }

  /**
   * PATCH /clients/:clientId/form-settings — the prototype's "Save changes":
   * the posted `fields` array IS the new document (the screen is one table, so
   * the client sends the whole list; order = array order). Locked prototype
   * fields keep their forced state, `show:false` clears `required` (prototype
   * behaviour), and a key that is not a prototype row becomes a custom field.
   */
  async save(user: AuthedUser, clientId: string, input: FormFieldInput[]) {
    const client = await this.authorise(user, clientId);
    // The current effective doc is the fallback for any flag the body omits.
    const stored = await this.loadStored(clientId);
    const current = stored.doc ? this.normalise(stored.doc) : this.prototypeDefaults();
    const fields = this.normalise(input, current);
    const saved = await this.persist(clientId, fields);
    const echoed = this.normalise(saved.doc ?? fields);
    return {
      data: {
        clientId,
        clientName: client.name,
        schoolCode: client.school_code,
        source: 'stored' as const,
        updatedAt: saved.updatedAt,
        fields: echoed,
        counts: countFields(echoed),
      },
      meta: { storage: STORAGE_PATH, persisted: true },
    };
  }

  /**
   * DELETE /clients/:clientId/form-settings/custom/:fieldId — remove ONE custom
   * field (prototype's custom rows are the only removable ones; a fixed column
   * is switched off with Show, never deleted → 409).
   */
  async removeCustom(user: AuthedUser, clientId: string, fieldKey: string) {
    const client = await this.authorise(user, clientId);
    const stored = await this.loadStored(clientId);
    const current = stored.doc ? this.normalise(stored.doc) : this.prototypeDefaults();
    const target = current.find((f) => f.key === fieldKey);
    if (!target) {
      throw new NotFoundException({
        code: 'FIELD_NOT_FOUND',
        message: `No field "${fieldKey}" in this school's form settings`,
      });
    }
    if (!target.custom) {
      throw new ConflictException({
        code: 'NOT_A_CUSTOM_FIELD',
        message: `"${target.label}" is a fixed form column — switch Show off instead of deleting it`,
      });
    }
    const next = current.filter((f) => f.key !== fieldKey).map((f, i) => ({ ...f, order: i }));
    const saved = await this.persist(clientId, next);
    return {
      data: {
        clientId,
        clientName: client.name,
        schoolCode: client.school_code,
        source: 'stored' as const,
        updatedAt: saved.updatedAt,
        removed: { key: target.key, label: target.label },
        fields: this.normalise(saved.doc ?? next),
        counts: countFields(next),
      },
      meta: { storage: STORAGE_PATH, persisted: true },
    };
  }

  /** POST /clients/:clientId/form-settings/reset — the prototype's "Reset to defaults" sheet. */
  async reset(user: AuthedUser, clientId: string) {
    const client = await this.authorise(user, clientId);
    const fields = this.prototypeDefaults();
    const saved = await this.persist(clientId, fields);
    return {
      data: {
        clientId,
        clientName: client.name,
        schoolCode: client.school_code,
        source: 'stored' as const,
        updatedAt: saved.updatedAt,
        fields: this.normalise(saved.doc ?? fields),
        counts: countFields(fields),
      },
      meta: {
        storage: STORAGE_PATH,
        persisted: true,
        reason: 'Reset to the prototype default field set (locked rows restored; custom fields removed).',
      },
    };
  }

  // ── guards ────────────────────────────────────────────────────────────────

  /**
   * D-93/D-94 vendor-side gate + tenant gate. Order matters: role/tenant 403
   * outranks the 404 id guard (no existence oracle), and the client claim is
   * checked before ANY query.
   */
  private async authorise(user: AuthedUser | undefined, clientId: string): Promise<{ id: string; name: string; school_code: string }> {
    if (!user) throw new ForbiddenException({ code: 'NO_VENDOR_SCOPE', message: 'Vendor scope required' });
    if (user.role !== 'super_admin' && user.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Form settings here are vendor-side only (the vendor console); school accounts use their own school endpoints',
      });
    }
    if (!user.vendor) {
      throw new ForbiddenException({ code: 'NO_VENDOR_SCOPE', message: 'Vendor scope required' });
    }
    if (typeof clientId !== 'string' || !UUID_RE.test(clientId)) {
      throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' }); // uuid column → no query on garbage
    }
    const r = await this.pool.query(
      `SELECT id, name, school_code
         FROM clients
        WHERE id = $1
          AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)
          AND deleted_at IS NULL`,
      [clientId, user.vendor],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' }); // BR-004: own scope only
    return { id: row.id, name: row.name ?? null, school_code: row.school_code ?? null };
  }

  // ── storage ───────────────────────────────────────────────────────────────

  /** Read the stored student field doc (real row) — null doc when the school has none. */
  private async loadStored(clientId: string): Promise<{ doc: unknown; updatedAt: string | null }> {
    const r = await this.pool.query(
      `SELECT settings -> 'fields' -> 'student' AS doc, updated_at
         FROM form_settings
        WHERE client_id = $1`,
      [clientId],
    );
    const row = r.rows[0];
    if (!row) return { doc: null, updatedAt: null };
    return { doc: row.doc ?? null, updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null };
  }

  /**
   * Real upsert (`form_settings` is UNIQUE(client_id)). `settings` is merged, not
   * replaced: a `fields` OBJECT is preserved so `fields.teacher` / `fields.staff`
   * (and any other key another module wrote) survive; a non-object `fields`
   * value is the only thing dropped.
   */
  private async persist(clientId: string, fields: FormField[]) {
    const r = await this.pool.query(
      `INSERT INTO form_settings (client_id, settings, updated_at)
       VALUES ($1, jsonb_build_object('fields', jsonb_build_object('student', $2::jsonb)), now())
       ON CONFLICT (client_id) DO UPDATE SET
         settings = jsonb_set(
           CASE WHEN jsonb_typeof(form_settings.settings -> 'fields') = 'object'
                THEN COALESCE(form_settings.settings, '{}'::jsonb)
                ELSE COALESCE(form_settings.settings, '{}'::jsonb) - 'fields' END,
           '{fields}',
           CASE WHEN jsonb_typeof(form_settings.settings -> 'fields') = 'object'
                THEN form_settings.settings -> 'fields'
                ELSE '{}'::jsonb END
             || jsonb_build_object('student', EXCLUDED.settings -> 'fields' -> 'student'),
           true),
         updated_at = now()
       RETURNING settings -> 'fields' -> 'student' AS doc, updated_at`,
      [clientId, JSON.stringify(fields)],
    );
    const row = r.rows[0];
    return { doc: row?.doc ?? null, updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : null };
  }

  // ── normalisation ─────────────────────────────────────────────────────────

  private prototypeDefaults(): FormField[] {
    return PROTOTYPE_FORM_FIELDS.map((f, i) => ({ ...f, order: i }));
  }

  /**
   * Canonicalise a posted/stored list against the prototype: one entry per key
   * (400 on a duplicate), locked rows forced to Show+Required and never
   * teacher-editable, `show:false` clears `required`, dropdowns must carry
   * options. Fixed prototype rows keep their prototype label/type (the vendor
   * console can only toggle them and add custom fields — it is not an editor
   * for the fixed columns).
   *
   * `base` = the CURRENT effective doc (stored row, else the prototype set).
   * A flag the caller omitted falls back to the current value — never to a
   * silent default, so a partial body can't flip 11 rows to "required" or
   * re-show a field the school switched off.
   */
  private normalise(input: unknown, base?: FormField[]): FormField[] {
    if (!Array.isArray(input)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'fields must be an array' });
    }
    if (!input.length) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'fields must contain at least one field' });
    }
    const defaults = new Map(PROTOTYPE_FORM_FIELDS.map((f) => [f.key, f]));
    const current = new Map((base ?? []).map((f) => [f.key, f]));
    const seen = new Set<string>();
    const out: FormField[] = [];
    input.forEach((raw, i) => {
      const f = (raw ?? {}) as FormFieldInput;
      const key = typeof f.key === 'string' ? f.key.trim() : '';
      if (!KEY_RE.test(key)) {
        throw new BadRequestException({ code: 'VALIDATION', message: `field[${i}]: key must match ${KEY_RE}` });
      }
      if (seen.has(key)) {
        throw new BadRequestException({ code: 'DUPLICATE_FIELD_KEY', message: `field "${key}" appears twice` });
      }
      seen.add(key);
      const def = defaults.get(key);
      const type = this.fieldType(f.type, i);
      if (def) {
        const show = def.locked ? true : boolOr(f.show, current.get(key)?.show, def.show);
        out.push({
          ...def,
          show,
          required: def.locked ? true : show && boolOr(f.required, current.get(key)?.required, def.required),
          teacherEditable: def.locked ? false : boolOr(f.teacherEditable, current.get(key)?.teacherEditable, def.teacherEditable),
          order: i,
        });
        return;
      }
      // A key that is not a prototype row → a custom field (prototype:
      // "Add custom field · Text, number, date or dropdown").
      const prev = current.get(key);
      const options = Array.isArray(f.options)
        ? f.options.filter((o): o is string => typeof o === 'string' && o.trim() !== '').map((o) => o.trim())
        : (prev?.options ?? []);
      const finalType = f.type === undefined && prev ? prev.type : type;
      if (finalType === 'dropdown' && !options.length) {
        throw new BadRequestException({ code: 'DROPDOWN_OPTIONS_REQUIRED', message: `custom field "${key}" is a dropdown and needs at least one option` });
      }
      const show = boolOr(f.show, prev?.show, true);
      out.push({
        key,
        label: (typeof f.label === 'string' && f.label.trim()) || prev?.label || key,
        type: finalType,
        show,
        required: show && boolOr(f.required, prev?.required, false),
        locked: false,
        teacherEditable: boolOr(f.teacherEditable, prev?.teacherEditable, true),
        custom: true,
        sensitive: prev?.sensitive ?? false,
        // A stored hint (a school's own wording) wins; otherwise the prototype's
        // custom-row shape — never `null`, which the console renders as a
        // fabricated `Text · key <key>`.
        hint: prev?.hint ?? customFieldHint(finalType, options),
        options,
        order: i,
      });
    });
    return out;
  }

  private fieldType(raw: unknown, index: number): FormFieldType {
    if (raw === undefined || raw === null) return 'text';
    if (typeof raw !== 'string' || !(FORM_FIELD_TYPES as readonly string[]).includes(raw)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: `field[${index}]: type must be one of ${FORM_FIELD_TYPES.join('|')}`,
      });
    }
    return raw as FormFieldType;
  }
}

/** First defined boolean wins; a missing flag falls back to the current/prototype state. */
function boolOr(...values: (boolean | undefined)[]): boolean {
  for (const v of values) if (typeof v === 'boolean') return v;
  return false;
}

function countFields(fields: FormField[]) {
  return {
    total: fields.length,
    shown: fields.filter((f) => f.show).length,
    required: fields.filter((f) => f.required).length,
    custom: fields.filter((f) => f.custom).length,
  };
}
