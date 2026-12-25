import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import {
  EntityDoc,
  EntityKey,
  ENTITY_KEYS,
  ENTITY_TAB,
  applyFormFilter,
  assertRequiredFields,
  normalizeEntityDoc,
  validateEntityDocWrite,
  visibleFieldKeys,
} from './form-settings.constants';

/**
 * FORM SETTINGS service — the ONE reader/writer every other surface uses.
 *
 * Owner ruling 2026-12-19: the tenant's Form Settings document is the single
 * source of truth — View settings, card view, Edit form, Add form, ID-card
 * design, production and print all read it. The storage stays the existing
 * `form_settings` row per client (PRS 14.3, unique client_id); this service
 * only adds the entity view on top, so there is no second table to drift.
 */
@Injectable()
export class FormSettingsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** The stored settings jsonb of one campus (null when the campus has no row). */
  async rawSettings(clientId: string): Promise<{ id: string; settings: any; updatedAt: string } | null> {
    const r = await this.pool.query(
      `SELECT id, settings, updated_at FROM form_settings WHERE client_id = $1 LIMIT 1`,
      [clientId],
    );
    if (!r.rows.length) return null;
    return { id: r.rows[0].id, settings: r.rows[0].settings ?? {}, updatedAt: r.rows[0].updated_at };
  }

  /** One entity's document for a campus (prototype defaults fill any gap). */
  async entityDoc(clientId: string, entity: EntityKey): Promise<{ doc: EntityDoc; settings: any; updatedAt: string | null }> {
    const row = await this.rawSettings(clientId);
    return {
      doc: normalizeEntityDoc(row?.settings ?? {}, entity),
      settings: row?.settings ?? {},
      updatedAt: row?.updatedAt ?? null,
    };
  }

  /** All three entity documents of a campus (one query). */
  async allEntityDocs(clientId: string): Promise<Record<EntityKey, EntityDoc>> {
    const row = await this.rawSettings(clientId);
    const settings = row?.settings ?? {};
    return {
      students: normalizeEntityDoc(settings, 'students'),
      teachers: normalizeEntityDoc(settings, 'teachers'),
      staff: normalizeEntityDoc(settings, 'staff'),
    };
  }

  /**
   * Persist one entity's document back into the campus's single settings row.
   * The compact app shape (`k/on/req/lock`) is what stays on disk — the rest of
   * the document (`admn`, the other entities) is preserved untouched.
   */
  async saveEntityDoc(clientId: string, entity: EntityKey, input: any): Promise<{ doc: EntityDoc; updatedAt: string }> {
    const existing = await this.entityDoc(clientId, entity);
    const next = validateEntityDocWrite(entity, existing.doc, input);
    const settings = existing.settings && typeof existing.settings === 'object' ? { ...existing.settings } : {};
    const tab = ENTITY_TAB[entity];
    settings.fields = {
      ...(settings.fields ?? {}),
      [tab]: next.fields.map((f) => ({
        k: f.key, label: f.label, on: f.show, req: f.required, lock: f.locked, type: f.type, options: f.options,
      })),
    };
    settings.custom = {
      ...(settings.custom ?? {}),
      [tab]: next.custom.map((c) => ({
        id: c.id, label: c.label, type: c.type, on: c.show, req: c.required, options: c.options,
      })),
    };
    if (next.admissionMode === 'manual') settings.admn = 'manual';
    else if (settings.admn === undefined) settings.admn = 'auto';
    const r = await this.pool.query(
      `INSERT INTO form_settings (client_id, settings, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (client_id) DO UPDATE SET settings = EXCLUDED.settings, updated_at = now()
       RETURNING settings, updated_at`,
      [clientId, JSON.stringify(settings)],
    );
    return {
      doc: normalizeEntityDoc(r.rows[0].settings ?? {}, entity),
      updatedAt: r.rows[0].updated_at,
    };
  }

  /**
   * The snapshot a design instance / proof / print job stores at creation: the
   * school's CURRENT form settings, with the entity's show/required/locked set
   * frozen so a later Form Settings edit cannot silently change a locked proof.
   */
  async snapshot(clientId: string, entity: EntityKey): Promise<Record<string, unknown>> {
    const { doc, updatedAt } = await this.entityDoc(clientId, entity);
    return {
      source: 'form_settings',
      entity,
      tab: doc.tab,
      capturedAt: new Date().toISOString(),
      formSettingsUpdatedAt: updatedAt,
      admissionMode: doc.admissionMode,
      visible: visibleFieldKeys(doc),
      fields: doc.fields.map((f) => ({ ...f, options: [...f.options] })),
      custom: doc.custom.map((c) => ({ ...c, options: [...c.options] })),
    };
  }

  /**
   * Design / production / print gate. The snapshot (or the live document when a
   * caller sends no snapshot) decides: `show:false` keys are removed from the
   * payload, a missing `required:true` value is a 400 VALIDATION that names the
   * fields. Returns the filtered payload + the honest bookkeeping.
   */
  async filterPayload(
    clientId: string,
    entity: EntityKey,
    payload: Record<string, unknown> | null | undefined,
    snapshot?: any,
  ): Promise<{
    payload: Record<string, unknown>;
    fields: ReturnType<typeof applyFormFilter>['fields'];
    dropped: string[];
    source: 'snapshot' | 'form_settings';
  }> {
    const fromSnapshot = snapshot && typeof snapshot === 'object' && Array.isArray(snapshot.fields);
    const doc: EntityDoc = fromSnapshot ? (snapshot as EntityDoc) : (await this.entityDoc(clientId, entity)).doc;
    const { fields, missingRequired } = applyFormFilter(doc, payload);
    assertRequiredFields(doc, missingRequired);
    const values = payload && typeof payload === 'object' ? payload : {};
    const shown = new Set(fields.map((f) => f.key));
    const dropped = Object.keys(values).filter((k) => !shown.has(k));
    const out: Record<string, unknown> = {};
    for (const f of fields) out[f.key] = f.value;
    return { payload: out, fields, dropped, source: fromSnapshot ? 'snapshot' : 'form_settings' };
  }

  /**
   * GET /school/students/:id/card-payload (and its student/parent mirrors) —
   * the exact data the mobile ID-card preview and the print order consume: ONLY
   * the school's `show:true` fields. A field switched off in Form Settings is
   * absent from `fields` and listed in `hidden` (key + label only, never the
   * value).
   *
   * `classId` (optional) additionally resolves the class's project ACTIVE
   * design selection → `design:{designId,designName,color,accent}` so the app
   * can show the design name/colour it is rendering. Honest nulls when the
   * class/project/selection does not exist — never a made-up design.
   */
  async buildStudentCardPayload(
    clientId: string,
    student: {
      id: string;
      admission_no: string | null;
      full_name: string | null;
      roll_no: string | null;
      class_name: string | null;
      profile: any;
      custom_fields: any;
    },
    entity: EntityKey = 'students',
    classId?: string | null,
    /**
     * Owner ruling 2026-12-20 — the student's CURRENT approved photo URL
     * (`students.photo_asset_id` → photo_assets). Passed by the caller that has
     * already resolved it, so the card's `photo` field is the real link and not
     * a stale `profile.photo` string.
     */
    photoUrl?: string | null,
  ) {
    const { doc, updatedAt } = await this.entityDoc(clientId, entity);
    const p = (student.profile ?? {}) as Record<string, any>;
    const cf = (student.custom_fields ?? {}) as Record<string, any>;
    const cls = student.class_name
      ?? ((p.cls ?? [p.className ?? p.class, p.section].filter(Boolean).join(' · ')) || null);
    const values: Record<string, unknown> = {
      admno: student.admission_no ?? null,
      name: student.full_name ?? null,
      rollNo: student.roll_no ?? null,
      cls: cls || null,
      pphone: p.parentMobile ?? p.phone ?? p.mobile ?? p.fatherWhatsapp ?? p.fatherPhone ?? p.guardianPhone ?? p.motherMobile ?? null,
      gender: p.gender ?? null,
      dob: p.dob ?? null,
      blood: p.bloodGroup ?? p.blood_group ?? p.blood ?? null,
      religion: p.religion ?? null,
      caste: p.caste ?? null,
      subcaste: p.subcaste ?? null,
      father: p.fatherName ?? p.father ?? p.guardian ?? null,
      father_wa: p.fatherWhatsapp ?? p.fatherPhone ?? p.guardianPhone ?? null,
      mother: p.motherName ?? p.mother ?? null,
      mother_mobile: p.motherMobile ?? null,
      mother_wa: p.motherWhatsapp ?? null,
      email: p.email ?? null,
      address: p.address ?? null,
      photo: photoUrl ?? p.photo ?? null,
      aadhaar: p.aadhaar ?? null,
      session: p.session ?? p.academicSession ?? p.academicYear ?? p.academic_year ?? null,
      rfid: p.rfid ?? null,
      board: p.boarding ?? null,
      transport: p.transport ?? null,
      vehicle: p.vehicle ?? null,
      house: p.house ?? null,
      busRoute: p.busRoute ?? null,
      busNo: p.busNo ?? null,
    };
    for (const c of doc.custom) values[c.id] = cf[c.id] ?? cf[c.key] ?? null;

    const fields = doc.fields
      .filter((f) => f.show)
      .map((f) => ({
        key: f.key,
        label: f.label,
        type: f.type,
        required: f.required,
        locked: f.locked,
        options: f.options,
        value: values[f.key] ?? null,
      }));
    const custom = doc.custom
      .filter((c) => c.show)
      .map((c) => ({
        key: c.key,
        id: c.id,
        label: c.label,
        type: c.type,
        required: c.required,
        options: c.options,
        value: values[c.id] ?? null,
      }));
    const hidden = doc.fields.filter((f) => !f.show).map((f) => ({ key: f.key, label: f.label }));
    // What the card would still be missing (honest, never a made-up value).
    const missing = fields.filter((f) => f.required && (f.value === null || f.value === ''));
    return {
      entity,
      source: 'form_settings' as const,
      studentId: student.id,
      formSettingsUpdatedAt: updatedAt,
      fields,
      custom,
      hidden,
      // Alias form of the same list, so a client that expects plain keys does
      // not have to re-map it (identical data, never a second source of truth).
      hiddenKeys: hidden.map((h) => h.key),
      hiddenCount: hidden.length,
      missingRequired: missing.map((f) => f.key),
      missingRequiredFields: missing.map((f) => ({ key: f.key, label: f.label })),
      admissionMode: doc.admissionMode,
      // The design the app should render (project ACTIVE selection, tenant-wide).
      design: await this.selectedCardDesign(clientId, classId ?? null),
    };
  }

  /**
   * The class's project ACTIVE design selection (tenant-wide, migration 0072)
   * → `{designId, designName, color, accent}`. `color` is the design's
   * background colour from its latest template_version design_json. Every value
   * is null when the class, its project or the project's selection is missing —
   * a caller renders "—", never an invented design.
   */
  async selectedCardDesign(
    clientId: string,
    classId: string | null | undefined,
  ): Promise<{ designId: string | null; designName: string | null; color: string | null; accent: string | null }> {
    const none = { designId: null, designName: null, color: null, accent: null };
    if (!classId || !clientId) return none;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(classId)) return none;
    try {
      const r = await this.pool.query(
        `SELECT ds.design_id, t.name AS design_name, tv.design_json
           FROM classes c
           JOIN projects p ON p.id = c.project_id AND p.client_id = $2
           JOIN design_selections ds ON ds.project_id = p.id AND ds.active AND ds.client_id = $2
           JOIN templates t ON t.id = ds.design_id
           LEFT JOIN LATERAL (
             SELECT design_json FROM template_versions
              WHERE template_id = t.id ORDER BY version DESC LIMIT 1
           ) tv ON TRUE
          WHERE c.id = $1 AND c.deleted_at IS NULL
          LIMIT 1`,
        [classId, clientId],
      );
      const row = r.rows[0];
      if (!row) return none;
      const design = (row.design_json ?? {}) as Record<string, any>;
      return {
        designId: row.design_id ?? null,
        designName: row.design_name ?? null,
        color: design.background ?? design.color ?? null,
        accent: design.accent ?? null,
      };
    } catch {
      // Pre-0072 database (no design_selections): the payload must still serve
      // its fields — an absent design is the honest answer.
      return none;
    }
  }

  /** The three entities, in display order (used by the owner console read). */
  get entities(): readonly EntityKey[] {
    return ENTITY_KEYS;
  }
}
