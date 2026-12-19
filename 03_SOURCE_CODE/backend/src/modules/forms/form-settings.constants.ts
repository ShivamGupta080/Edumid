import { BadRequestException, ConflictException } from '@nestjs/common';

/**
 * FORM SETTINGS — the tenant's SINGLE SOURCE OF TRUTH (owner ruling 2026-12-19).
 *
 * Every surface that shows or uses a field — View settings / card view, the
 * Edit form, the Add form, the ID-card designer, production, print — reads the
 * school's Form Settings document for that entity. There is no second,
 * device-local source of truth.
 *
 * Stored shape (unchanged, one `form_settings` row per client, PRS 14.3):
 *   { admn:'auto'|'manual',
 *     fields:{ student:[...], teacher:[...], staff:[...] },
 *     custom:{ student:[...], teacher:[...], staff:[...] } }
 * The app's compact keys (`k`,`on`,`req`,`lock`) and the canonical document
 * keys (`key`,`show`,`required`,`locked`,`type`,`options`) are the SAME field;
 * `normalizeEntityDoc` is the one place that translates between them.
 */
export type EntityKey = 'students' | 'teachers' | 'staff';

/** The entity slug ⇄ the document's role-tab key. */
export const ENTITY_TAB: Record<EntityKey, 'student' | 'teacher' | 'staff'> = {
  students: 'student',
  teachers: 'teacher',
  staff: 'staff',
};

export const ENTITY_KEYS: readonly EntityKey[] = ['students', 'teachers', 'staff'] as const;

/** A path segment like `students` / `teachers` / `staff` → entity (null otherwise). */
export function entityFromSlug(id: string): EntityKey | null {
  const k = String(id ?? '').trim().toLowerCase();
  return (ENTITY_KEYS as readonly string[]).includes(k) ? (k as EntityKey) : null;
}

/** One field of an entity document — the canonical shape every surface reads. */
export interface FieldDoc {
  key: string;
  label: string;
  type: string;
  show: boolean;
  required: boolean;
  locked: boolean;
  options: string[];
}

/** A school-defined custom field on the same entity. */
export interface CustomFieldDoc {
  id: string;
  key: string;
  label: string;
  type: string;
  show: boolean;
  required: boolean;
  options: string[];
}

export interface EntityDoc {
  entity: EntityKey;
  tab: 'student' | 'teacher' | 'staff';
  admissionMode: 'auto' | 'manual';
  fields: FieldDoc[];
  custom: CustomFieldDoc[];
}

const F = (
  key: string,
  label: string,
  opts: Partial<Pick<FieldDoc, 'show' | 'required' | 'locked' | 'type' | 'options'>> = {},
): FieldDoc => ({
  key,
  label,
  type: opts.type ?? 'text',
  show: opts.show ?? true,
  required: opts.required ?? false,
  locked: opts.locked ?? false,
  options: opts.options ?? [],
});

/**
 * The prototype's Form Settings defaults (principal_app_prototype.html
 * `PR_FS_FIELDS`, mirrored by the Flutter `_default*()` lists). Used only when
 * the school's stored document has no fields for that entity yet — a school
 * that never saved Form Settings still gets the prototype's form, never an
 * empty form and never a device-local copy.
 */
export const DEFAULT_FIELDS: Record<EntityKey, FieldDoc[]> = {
  students: [
    F('admno', 'Admission Number', { required: true, locked: true }),
    F('name', 'Full name', { required: true }),
    F('cls', 'Class & section', { required: true }),
    F('pphone', 'Parent phone', { required: true }),
    F('gender', 'Gender'),
    F('dob', 'Date of birth'),
    F('blood', 'Blood group'),
    F('religion', 'Religion'),
    F('caste', 'Caste'),
    F('subcaste', 'Sub-caste'),
    F('father', 'Father name'),
    F('father_wa', 'Father WhatsApp'),
    F('mother', 'Mother name'),
    F('mother_mobile', 'Mother mobile'),
    F('mother_wa', 'Mother WhatsApp'),
    F('email', 'Email'),
    F('address', 'Address'),
    F('photo', 'Photo'),
    F('aadhaar', 'Aadhaar'),
    F('session', 'Academic session'),
    F('rfid', 'RFID'),
    F('board', 'Boarding type'),
    F('transport', 'Transport mode'),
    F('vehicle', 'Vehicle number'),
    F('house', 'House'),
    F('busRoute', 'Bus route'),
    F('busNo', 'Bus number'),
  ],
  teachers: [
    F('empid', 'Employee ID', { required: true, locked: true }),
    F('name', 'Full name', { required: true }),
    F('classes', 'Assigned classes', { required: true }),
    F('subjects', 'Subjects', { show: false }),
    F('phone', 'Mobile number', { required: true }),
    F('email', 'Email', { required: true }),
    F('photo', 'Photo'),
    F('designation', 'Designation'),
    F('qualification', 'Qualification'),
    F('specialization', 'Specialization'),
    F('experience', 'Experience (years)', { type: 'number' }),
    F('dateOfJoining', 'Date of joining', { type: 'date' }),
    F('bloodGroup', 'Blood group'),
    F('address', 'Address'),
    F('emergencyName', 'Emergency contact name'),
    F('emergencyPhone', 'Emergency contact phone'),
    F('password', 'Password', { required: true, type: 'password' }),
  ],
  staff: [
    F('staffid', 'Staff ID', { required: true, locked: true }),
    F('name', 'Full name', { required: true }),
    F('dept', 'Department / duty', { required: true }),
    F('phone', 'Mobile number', { required: true }),
    F('email', 'Email', { required: true }),
    F('photo', 'Photo'),
    F('qualification', 'Qualification'),
    F('role', 'Role / designation'),
    F('employmentType', 'Employment type'),
    F('workLocation', 'Work location'),
    F('shift', 'Shift timing'),
    F('bloodGroup', 'Blood group'),
    F('address', 'Address'),
    F('emergencyName', 'Emergency contact name'),
    F('emergencyPhone', 'Emergency contact phone'),
    F('password', 'Password', { required: true, type: 'password' }),
  ],
};

const FIELD_TYPES = new Set([
  'text', 'number', 'date', 'email', 'phone', 'password', 'select', 'photo', 'boolean',
]);

/** A stored field entry (compact `k/on/req/lock` or canonical) → one FieldDoc. */
function normaliseField(raw: any, defaultLabel?: string): FieldDoc {
  const key = String(raw?.key ?? raw?.k ?? raw?.id ?? '').trim();
  const optionsRaw = raw?.options ?? raw?.opts ?? [];
  const options = Array.isArray(optionsRaw)
    ? optionsRaw
        .map((o: any) => (typeof o === 'string' ? o : String(o?.label ?? o?.value ?? '')))
        .filter((o: string) => o.length > 0)
    : [];
  const type = String(raw?.type ?? raw?.t ?? 'text').toLowerCase();
  const label = String(raw?.label ?? '').trim();
  return {
    key,
    label: label || defaultLabel || key,
    type: FIELD_TYPES.has(type) ? type : 'text',
    show: raw?.show ?? raw?.on ?? true,
    required: raw?.required ?? raw?.req ?? false,
    locked: raw?.locked ?? raw?.lock ?? false,
    options,
  };
}

/** A stored custom-field entry → CustomFieldDoc (the prototype's `id` is its key). */
function normaliseCustom(raw: any, i: number): CustomFieldDoc {
  const id = String(raw?.id ?? raw?.key ?? raw?.k ?? `cf_${i + 1}`).trim();
  const optionsRaw = raw?.options ?? [];
  return {
    id,
    key: String(raw?.key ?? raw?.k ?? id),
    label: String(raw?.label ?? id),
    type: String(raw?.type ?? 'text'),
    show: raw?.show ?? raw?.on ?? true,
    required: raw?.required ?? raw?.req ?? false,
    options: Array.isArray(optionsRaw)
      ? optionsRaw.map((o: any) => (typeof o === 'string' ? o : String(o?.label ?? o?.value ?? ''))).filter(Boolean)
      : [],
  };
}

/** The document for one entity, filled with the prototype defaults when absent. */
export function normalizeEntityDoc(settings: any, entity: EntityKey): EntityDoc {
  const tab = ENTITY_TAB[entity];
  const s = settings && typeof settings === 'object' && !Array.isArray(settings) ? settings : {};
  const stored = Array.isArray(s?.fields?.[tab]) ? (s.fields[tab] as any[]) : [];
  const defs = DEFAULT_FIELDS[entity];
  const byKey = new Map(defs.map((d) => [d.key, d]));
  const fields: FieldDoc[] = [];
  for (const raw of stored) {
    const f = normaliseField(raw, byKey.get(String(raw?.k ?? raw?.key ?? ''))?.label);
    if (!f.key) continue;
    const def = byKey.get(f.key);
    // A stored row only carries the flags it set; the prototype default fills
    // the type/options (label + show/req/lock always come from the stored row).
    if (def) {
      f.type = raw?.type !== undefined ? f.type : def.type;
      if (!f.options.length) f.options = def.options;
    }
    fields.push(f);
  }
  // The school's saved list IS the form. Defaults fill a school that never
  // saved one (and locked prototype fields, which can never be dropped).
  if (!stored.length) {
    for (const d of defs) fields.push({ ...d, options: [...d.options] });
  } else {
    for (const d of defs) {
      if (d.locked && !fields.some((f) => f.key === d.key)) fields.push({ ...d, options: [...d.options] });
    }
  }

  const customRaw = Array.isArray(s?.custom?.[tab]) ? (s.custom[tab] as any[]) : [];
  const custom = customRaw.map((c, i) => normaliseCustom(c, i));

  return {
    entity,
    tab,
    admissionMode: s?.admn === 'manual' ? 'manual' : 'auto',
    fields,
    custom,
  };
}

/** The keys that reach the design / print / production payload (show:true only). */
export function visibleFieldKeys(doc: EntityDoc): string[] {
  return doc.fields.filter((f) => f.show).map((f) => f.key);
}

/** Keys that must carry a value before a card can be generated. */
export function requiredFieldKeys(doc: EntityDoc): string[] {
  return doc.fields.filter((f) => f.required && f.show).map((f) => f.key);
}

/**
 * Validate an incoming entity-document write (PUT /school/forms/:id).
 * Throws 400 INVALID_SETTINGS for a malformed body; throws 409 FIELD_LOCKED
 * when a locked field's immutable contract (present + shown) is broken.
 */
export function validateEntityDocWrite(entity: EntityKey, existing: EntityDoc, input: any): EntityDoc {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new BadRequestException({ code: 'INVALID_SETTINGS', message: 'fields must be an array' });
  }
  const rawFields = Array.isArray(input.fields)
    ? input.fields
    : Array.isArray(input?.[entity])
      ? input[entity]
      : null;
  if (!rawFields) {
    throw new BadRequestException({
      code: 'INVALID_SETTINGS',
      message: 'send { fields:[{key,label,type,show,required,locked,options}] } or the full settings document',
    });
  }

  const next: FieldDoc[] = [];
  const seen = new Set<string>();
  rawFields.forEach((raw: any, i: number) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new BadRequestException({ code: 'INVALID_SETTINGS', message: `fields[${i}] must be an object` });
    }
    const key = String(raw.key ?? raw.k ?? '').trim();
    if (!key) throw new BadRequestException({ code: 'INVALID_SETTINGS', message: `fields[${i}].key is required` });
    if (seen.has(key)) throw new BadRequestException({ code: 'INVALID_SETTINGS', message: `fields.${key} is duplicated` });
    seen.add(key);
    for (const flag of ['show', 'required', 'locked']) {
      const v = raw[flag] ?? raw[flag === 'show' ? 'on' : flag === 'required' ? 'req' : 'lock'];
      if (v !== undefined && typeof v !== 'boolean') {
        throw new BadRequestException({
          code: 'INVALID_SETTINGS',
          message: `fields.${key}.${flag} must be a boolean`,
        });
      }
    }
    const type = String(raw.type ?? 'text').toLowerCase();
    if (!FIELD_TYPES.has(type)) {
      throw new BadRequestException({
        code: 'INVALID_SETTINGS',
        message: `fields.${key}.type must be one of ${[...FIELD_TYPES].join(', ')}`,
      });
    }
    next.push({
      key,
      label: String(raw.label ?? key).trim() || key,
      type,
      show: raw.show ?? raw.on ?? true,
      required: raw.required ?? raw.req ?? false,
      locked: raw.locked ?? raw.lock ?? false,
      options: Array.isArray(raw.options)
        ? raw.options.map((o: any) => String(typeof o === 'string' ? o : o?.label ?? '')).filter(Boolean)
        : [],
    });
  });

  // locked:true → immutable: the field must stay present and shown.
  for (const prev of existing.fields.filter((f) => f.locked)) {
    const now = next.find((f) => f.key === prev.key);
    if (!now || !now.show) {
      throw new ConflictException({
        code: 'FIELD_LOCKED',
        field: prev.key,
        message: `${prev.label} (${prev.key}) is locked and must stay on the ${entity} form`,
      });
    }
  }

  const rawCustom = input.custom === undefined
    ? existing.custom.map((c) => ({
        id: c.id, key: c.key, label: c.label, type: c.type,
        on: c.show, req: c.required, options: c.options,
      }))
    : input.custom;
  if (!Array.isArray(rawCustom)) {
    throw new BadRequestException({ code: 'INVALID_SETTINGS', message: 'custom must be an array' });
  }
  const custom = rawCustom.map((c: any, i: number) => {
    if (!c || typeof c !== 'object' || Array.isArray(c)) {
      throw new BadRequestException({ code: 'INVALID_SETTINGS', message: `custom[${i}] must be an object` });
    }
    return normaliseCustom(c, i);
  });

  return {
    entity,
    tab: ENTITY_TAB[entity],
    admissionMode: input.admissionMode === 'manual' || input.admn === 'manual' ? 'manual' : existing.admissionMode,
    fields: next,
    custom,
  };
}

/**
 * A card / print payload → the fields that actually go to design, production
 * and print. `show:false` fields are REMOVED; a shown `required:true` field
 * without a value is an honest 400 (the list of missing fields travels with it).
 * Locked fields are enforced at the write route (409 FIELD_LOCKED); this
 * function never invents or edits a value.
 */
export function applyFormFilter(
  doc: EntityDoc,
  payload: Record<string, unknown> | null | undefined,
): { fields: Array<{ key: string; label: string; type: string; value: unknown; required: boolean; locked: boolean }>; missingRequired: string[] } {
  const values = payload && typeof payload === 'object' ? payload : {};
  const out: Array<{ key: string; label: string; type: string; value: unknown; required: boolean; locked: boolean }> = [];
  const missingRequired: string[] = [];
  for (const f of doc.fields) {
    if (!f.show) continue; // switched OFF → never reaches the payload
    const value = values[f.key];
    const empty = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
    if (empty) {
      if (f.required) missingRequired.push(f.key);
      continue;
    }
    out.push({ key: f.key, label: f.label, type: f.type, value, required: f.required, locked: f.locked });
  }
  return { fields: out, missingRequired };
}

/** 400 VALIDATION naming every required field the payload did not carry. */
export function assertRequiredFields(doc: EntityDoc, missingRequired: string[]): void {
  if (!missingRequired.length) return;
  const labels = missingRequired.map((k) => doc.fields.find((f) => f.key === k)?.label ?? k);
  throw new BadRequestException({
    code: 'VALIDATION',
    entity: doc.entity,
    missing: missingRequired,
    message: `Required ${doc.entity} field(s) missing: ${labels.join(', ')}`,
  });
}
