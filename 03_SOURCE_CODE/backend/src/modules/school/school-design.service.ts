import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { FormSettingsService } from '../forms/form-settings.service';
import { AuthedUser } from '../../common/guards/auth.guard';
import PDFDocument from 'pdfkit';
import { STUDIO_CATALOG, catalogDesignJson } from './school-design.catalog';

/**
 * DESIGN & PROOF STUDIO (PR3) — school-scoped (2026-12-20).
 *
 * Owner ruling: a Principal selects ONE design per project and it applies to
 * the WHOLE tenant (campus). Assignment rules (design + one Form Setting field
 * + operator + values) refine per-student. A student matching exactly one rule
 * gets that rule's design; matching none falls back to the project's tenant-wide
 * selection; matching 2+ rules = Conflict (never silently prioritized). A
 * locked project is immutable — changes go through a change request. Proof
 * reading PDF is generated on demand (pdfkit), never stored here.
 *
 * Authority set (existing role names, no new role invented): school_admin
 * (Principal), super_principal (Super Principal, Principal-equivalent),
 * vice_principal, school_coordinator, admin (platform) + super_admin (Owner,
 * isSuperAdmin bypass). teacher / staff are READ-ONLY (PDF own-class only).
 */

const STUDIO_AUTHORITY_ROLES = [
  'school_admin', 'super_principal', 'vice_principal', 'school_coordinator', 'admin',
] as const;
const STUDIO_READER_ROLES = ['teacher', 'staff'] as const;
const RULE_OPS = ['in', 'eq', 'neq', 'has', 'empty'] as const;

/**
 * Normalise a design_change_requests.status for the READ side. The column was
 * once written with the raw decision ('approve' / 'reject'); the schema's
 * declared vocabulary is 'pending | approved | rejected'. Old rows must still
 * read as the canonical value, so both are mapped here — 'pending' passes
 * through untouched. Never mutate the stored value on read.
 */
function normalizeChangeStatus(s: string | null | undefined): string {
  if (s === 'approve') return 'approved';
  if (s === 'reject') return 'rejected';
  return s ?? 'pending';
}

/**
 * Class-name normalization — the roster stores names like "Class 10-A" while
 * clients send "10-A", "class 10a" or "X-A". Strip the `Class` prefix, upper-
 * case, collapse separators and map Roman numerals (the prototype's PG..12th
 * ladder) so all three variants match the stored value.
 */
const ROMAN: Record<string, string> = {
  I: '1', II: '2', III: '3', IV: '4', V: '5', VI: '6', VII: '7', VIII: '8', IX: '9', X: '10', XI: '11', XII: '12',
};
export function normalizeClass(name: string | null | undefined): string {
  let s = String(name ?? '').trim().toUpperCase();
  s = s.replace(/^CLASS[\s._-]*/, '');
  s = s.replace(/\bPRE\s*NURSERY\b/g, 'PG');
  s = s.replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  // grade+suffix forms → "10A"/"10TH" become "10-A"/"10" so they compare clean
  s = s.replace(/^(\d+)(?:ST|ND|RD|TH)$/, '$1');
  s = s.replace(/^(\d+)([A-Z])$/, '$1-$2');
  s = s.replace(/^([IVX]+)([A-Z])$/, '$1-$2');
  return s;
}
/** Normalized match: `Class 10-A` ↔ `10-A` ↔ `class 10a` ↔ `X-A` ↔ `10th`. */
export function classMatches(stored: string | null | undefined, filter: string | null | undefined): boolean {
  if (!filter) return true;
  const a = normalizeClass(stored);
  const b = normalizeClass(filter);
  if (!a || !b) return false;
  if (a === b) return true;
  // Roman-numeral grade form: "X-A" → "10-A", "XII" → "12"
  const roman = b.replace(/^([IVX]+)(?=-|$)/, (m) => ROMAN[m] ?? m);
  if (a === roman) return true;
  // Tolerate a missing section: "10" matches "10-A"; "10-B" does not match "10-A".
  if (a.startsWith(b + '-') || b.startsWith(a + '-')) return true;
  return false;
}

export interface DesignSelectionDto {
  projectId: string;
  designId: string;
  scope?: { classes?: string[]; students?: string[] };
}
export interface DesignRuleDto {
  designId: string;
  field: string;
  op: string;
  values?: string[];
}
export interface LockProjectDto {
  confirmations?: { source?: boolean; photos?: boolean; layout?: boolean };
}
export interface ChangeRequestDto {
  projectId: string;
  designId?: string;
  reason: string;
}
export interface DecideChangeDto {
  decision: 'approve' | 'reject';
  note?: string;
}

@Injectable()
export class SchoolDesignService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    @Optional() private formSettings?: FormSettingsService,
  ) {}

  /** Form Settings service, lazily built over the same pool (spec-friendly). */
  private get forms(): FormSettingsService {
    if (!this.formSettings) this.formSettings = new FormSettingsService(this.pool);
    return this.formSettings;
  }

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  private isAuthority(user: AuthedUser): boolean {
    return this.isSuperAdmin(user) || (STUDIO_AUTHORITY_ROLES as readonly string[]).includes(user?.role);
  }

  private isReader(user: AuthedUser): boolean {
    return this.isAuthority(user) || (STUDIO_READER_ROLES as readonly string[]).includes(user?.role);
  }

  private assertAuthority(user: AuthedUser, what: string): void {
    if (!this.isAuthority(user)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: `Only a Principal, Vice Principal, Co-ordinator or Owner may ${what}`,
      });
    }
  }

  private assertReader(user: AuthedUser): void {
    if (!this.isReader(user)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'You are not permitted to read the Design Studio' });
    }
  }

  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id ?? '')) {
      throw new NotFoundException({ code });
    }
  }

  /** Campus scope set (empty-not-leak). Owner sees ALL campuses; SP its own. */
  private async campusesFor(user: AuthedUser): Promise<string[]> {
    if (this.isSuperAdmin(user) || user?.role === 'admin') {
      const r = await this.pool.query(`SELECT id FROM clients WHERE deleted_at IS NULL`);
      return r.rows.map((x) => x.id as string);
    }
    if (user?.role === 'super_principal') {
      const r = await this.pool.query(`SELECT client_id FROM user_campuses WHERE user_id = $1`, [user.sub]);
      return r.rows.map((x) => x.client_id as string);
    }
    if (!user?.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    return [user.client];
  }

  private async assertProjectInScope(user: AuthedUser, projectId: string): Promise<{ client_id: string }> {
    this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
    const campuses = await this.campusesFor(user);
    const r = await this.pool.query(
      `SELECT client_id FROM projects WHERE id = $1 AND client_id = ANY($2::uuid[]) AND deleted_at IS NULL`,
      [projectId, campuses],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'PROJECT_NOT_FOUND' });
    return row;
  }

  private async designExists(user: AuthedUser, designId: string): Promise<void> {
    this.assertUuidId(designId, 'DESIGN_NOT_FOUND');
    const campuses = await this.campusesFor(user);
    const r = await this.pool.query(
      `SELECT id FROM templates
        WHERE id = $1 AND (client_id IS NULL OR client_id = ANY($2::uuid[]))`,
      [designId, campuses],
    );
    if (!r.rows.length) throw new NotFoundException({ code: 'DESIGN_NOT_FOUND' });
  }

  /** The school's Form Settings `students` doc (fields + custom). */
  private async studentsDoc(clientId: string) {
    return this.forms.entityDoc(clientId, 'students');
  }

  /** ── 1. GET /school/design-projects ─────────────────────────────────── */
  async listProjects(user: AuthedUser) {
    this.assertReader(user);
    const campuses = await this.campusesFor(user);
    const r = await this.pool.query(
      `SELECT p.id, p.name, p.status, p.product_kind, p.client_id,
              (SELECT count(*)::int FROM project_design_instances pdi WHERE pdi.project_id = p.id) AS instance_count,
              (SELECT count(*)::int FROM design_selections ds WHERE ds.project_id = p.id AND ds.active) AS selection_count,
              (SELECT count(*)::int FROM design_rules dr WHERE dr.project_id = p.id AND dr.deleted_at IS NULL) AS rule_count,
              (SELECT count(*)::int FROM students s WHERE s.client_id = p.client_id AND s.deleted_at IS NULL) AS card_count,
              (SELECT COALESCE(bool_or(dpm.locked), FALSE) FROM design_projects_meta dpm WHERE dpm.project_id = p.id) AS locked
         FROM projects p
        WHERE p.client_id = ANY($1::uuid[]) AND p.deleted_at IS NULL
        ORDER BY p.created_at DESC`,
      [campuses],
    );
    return {
      data: r.rows.map((p) => ({
        id: p.id,
        name: p.name,
        scope: 'All campuses · Students',
        designCount: Number(p.selection_count ?? 0) + Number(p.rule_count ?? 0),
        status: p.locked ? 'Locked' : (p.status ?? 'Draft'),
        due: null,
        stat: `${p.card_count} cards`,
        locked: p.locked === true,
      })),
    };
  }

  /** ── 1b. GET /school/design-projects/:id/instances ───────────────────── */
  async projectInstances(user: AuthedUser, projectId: string) {
    this.assertReader(user);
    await this.assertProjectInScope(user, projectId);
    const r = await this.pool.query(
      `SELECT pdi.id,
              tv.template_id AS design_id,
              t.name AS design_name,
              pdi.applicability AS scope,
              pdi.status,
              pdi.instance_revision AS version,
              pdi.created_at,
              (SELECT count(*)::int FROM design_proof_revisions dpr WHERE dpr.instance_id = pdi.id) AS proofs_count,
              (pdi.status = 'proof_locked'
               OR EXISTS(SELECT 1 FROM design_proof_revisions dpr
                          WHERE dpr.instance_id = pdi.id AND dpr.status IN ('locked','printed'))) AS locked
         FROM project_design_instances pdi
         JOIN template_versions tv ON tv.id = pdi.template_version_id
         JOIN templates t ON t.id = tv.template_id
        WHERE pdi.project_id = $1
        ORDER BY pdi.instance_revision ASC`,
      [projectId],
    );
    return {
      data: r.rows.map((x) => ({
        id: x.id,
        designId: x.design_id,
        designName: x.design_name,
        scope: x.scope ?? {},
        status: x.status,
        version: x.version,
        proofsCount: Number(x.proofs_count ?? 0),
        locked: x.locked === true,
        createdAt: x.created_at,
      })),
    };
  }

  /** ── 2. GET /school/designs — tenant designs + shared platform catalog ── */
  async listDesigns(user: AuthedUser) {
    this.assertReader(user);
    const campuses = await this.campusesFor(user);
    // A tenant created after migration 0073 has no catalog rows yet — seed them
    // once here (idempotent, same constant the migration used).
    for (const c of campuses) await this.ensureCatalog(c);
    const r = await this.pool.query(
      `SELECT t.id, t.name, t.product_kind, t.client_id,
              tv.design_json
         FROM templates t
         LEFT JOIN LATERAL (
           SELECT design_json FROM template_versions WHERE template_id = t.id ORDER BY version DESC LIMIT 1
         ) tv ON true
        WHERE t.catalog IS TRUE
          AND (t.client_id IS NULL OR t.client_id = ANY($1::uuid[]))
        ORDER BY (t.client_id IS NULL) ASC, t.created_at ASC`,
      [campuses],
    );
    const CAT: Record<string, string> = { student_id: 'Student ID', staff_id: 'Staff ID', id_card: 'ID Card' };
    return {
      data: r.rows.map((d) => {
        const dj = d.design_json ?? {};
        return {
          id: d.id,
          name: d.name,
          cat: dj.category ?? CAT[d.product_kind] ?? d.product_kind ?? 'Standard',
          desc: dj.description ?? `${d.name} — identity design`,
          color: dj.background ?? '#315efb',
          previewUrl: null,
        };
      }),
    };
  }

  /**
   * Idempotent catalog seed for ONE tenant (new schools after 0073). Inserts
   * the 5 prototype designs + their v1 design_json only when missing.
   * Returns how many designs were created (0 for an already-seeded tenant).
   */
  async ensureCatalog(clientId: string): Promise<number> {
    const have = await this.pool.query(
      `SELECT count(*)::int AS n FROM templates t
        WHERE t.client_id = $1 AND t.catalog IS TRUE AND t.name = ANY($2::text[])`,
      [clientId, STUDIO_CATALOG.map((d) => d.name)],
    );
    if (Number(have.rows[0]?.n ?? 0) >= STUDIO_CATALOG.length) return 0;
    let created = 0;
    for (const d of STUDIO_CATALOG) {
      const ins = await this.pool.query(
        `INSERT INTO templates (client_id, name, product_kind, catalog)
         SELECT $1, $2, 'student_id', TRUE
          WHERE NOT EXISTS (SELECT 1 FROM templates WHERE client_id = $1 AND name = $2)
         RETURNING id`,
        [clientId, d.name],
      );
      const id: string | undefined = ins.rows[0]?.id;
      if (!id) continue;
      await this.pool.query(
        `INSERT INTO template_versions (template_id, version, design_json, approved_at)
         SELECT $1, 1, $2::jsonb, now()
          WHERE NOT EXISTS (SELECT 1 FROM template_versions WHERE template_id = $1)`,
        [id, JSON.stringify(catalogDesignJson(d))],
      );
      created++;
    }
    return created;
  }

  /** ── 3. PUT /school/design-selection (tenant-wide) + GET ─────────────── */
  async setSelection(user: AuthedUser, dto: DesignSelectionDto) {
    this.assertAuthority(user, 'select a design');
    if (!dto?.projectId || !dto?.designId) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'projectId and designId are required' });
    }
    const proj = await this.assertProjectInScope(user, dto.projectId);
    await this.designExists(user, dto.designId);
    // a locked project is immutable (change-request only)
    const meta = await this.pool.query(`SELECT locked FROM design_projects_meta WHERE project_id = $1`, [dto.projectId]);
    if (meta.rows[0]?.locked) {
      throw new ForbiddenException({ code: 'PROJECT_LOCKED', message: 'This project is locked; raise a change request' });
    }
    const scope = {
      classes: Array.isArray(dto.scope?.classes) ? dto.scope.classes : [],
      students: Array.isArray(dto.scope?.students) ? dto.scope.students : [],
    };
    // validate scope classes belong to the school
    if (scope.classes.length) {
      const cls = await this.pool.query(
        `SELECT id FROM classes WHERE id = ANY($1::uuid[]) AND client_id = $2 AND deleted_at IS NULL`,
        [scope.classes, proj.client_id],
      );
      if (cls.rows.length !== scope.classes.length) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'scope.classes contains a class outside this campus' });
      }
    }
    const up = await this.pool.query(
      `INSERT INTO design_selections (client_id, project_id, design_id, scope, active, selected_by, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, TRUE, $5, now())
       ON CONFLICT (project_id) WHERE active
       DO UPDATE SET design_id = EXCLUDED.design_id, scope = EXCLUDED.scope,
                     selected_by = EXCLUDED.selected_by, updated_at = now()
       RETURNING id, project_id, design_id, scope`,
      [proj.client_id, dto.projectId, dto.designId, JSON.stringify(scope), user.sub],
    );
    await this.audit(user, 'design.selection.set', `project:${dto.projectId}`, proj.client_id, { design_id: dto.designId, scope });
    return { data: { project_id: dto.projectId, design_id: dto.designId, scope, selection_id: up.rows[0].id } };
  }

  async getSelection(user: AuthedUser, projectId?: string) {
    this.assertReader(user);
    const campuses = await this.campusesFor(user);
    const params: any[] = [campuses];
    let where = `ds.active AND ds.client_id = ANY($1::uuid[])`;
    if (projectId) {
      this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
      params.push(projectId);
      where += ` AND ds.project_id = $2`;
    }
    const r = await this.pool.query(
      `SELECT ds.id, ds.project_id, ds.design_id, ds.scope, ds.selected_by, ds.updated_at,
              t.name AS design_name, p.name AS project_name
         FROM design_selections ds
         LEFT JOIN templates t ON t.id = ds.design_id
         LEFT JOIN projects p ON p.id = ds.project_id
        WHERE ${where}
        ORDER BY ds.updated_at DESC`,
      params,
    );
    return { data: r.rows.map((s) => ({
      projectId: s.project_id, designId: s.design_id, designName: s.design_name,
      projectName: s.project_name, scope: s.scope ?? {}, selectedBy: s.selected_by, updatedAt: s.updated_at,
    })) };
  }

  /** ── 4. Rules CRUD ──────────────────────────────────────────────────── */
  private async validateRule(user: AuthedUser, projectId: string, dto: DesignRuleDto) {
    if (!dto?.designId || !dto?.field || !dto?.op) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'designId, field and op are required' });
    }
    if (!(RULE_OPS as readonly string[]).includes(dto.op)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `op must be one of ${RULE_OPS.join(', ')}` });
    }
    if ((dto.op === 'in' || dto.op === 'eq' || dto.op === 'neq') && (!Array.isArray(dto.values) || !dto.values.length)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `${dto.op} needs at least one value` });
    }
    const proj = await this.assertProjectInScope(user, projectId);
    await this.designExists(user, dto.designId);
    // field must be a Form Settings `students` field key
    const doc = await this.studentsDoc(proj.client_id);
    const known = [...doc.doc.fields.map((f) => f.key), ...doc.doc.custom.map((c) => c.key)];
    if (!known.includes(dto.field)) {
      throw new BadRequestException({
        code: 'INVALID_RULE_FIELD',
        message: `'${dto.field}' is not a field of the students Form Settings document`,
      });
    }
    return proj;
  }

  async createRule(user: AuthedUser, dto: DesignRuleDto & { projectId: string }) {
    this.assertAuthority(user, 'create an assignment rule');
    const proj = await this.validateRule(user, dto.projectId, dto);
    const meta = await this.pool.query(`SELECT locked FROM design_projects_meta WHERE project_id = $1`, [dto.projectId]);
    if (meta.rows[0]?.locked) {
      throw new ForbiddenException({ code: 'PROJECT_LOCKED', message: 'This project is locked; raise a change request' });
    }
    const ins = await this.pool.query(
      `INSERT INTO design_rules (client_id, project_id, design_id, field, op, values, created_by)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7) RETURNING id, design_id, field, op, values`,
      [proj.client_id, dto.projectId, dto.designId, dto.field, dto.op, JSON.stringify(dto.values ?? []), user.sub],
    );
    await this.audit(user, 'design.rule.created', `project:${dto.projectId}`, proj.client_id, { rule_id: ins.rows[0].id, field: dto.field });
    return { data: this.ruleRow(ins.rows[0]) };
  }

  async listRules(user: AuthedUser, projectId: string) {
    this.assertReader(user);
    await this.assertProjectInScope(user, projectId);
    const r = await this.pool.query(
      `SELECT id, design_id, field, op, values, created_at, updated_at
         FROM design_rules WHERE project_id = $1 AND deleted_at IS NULL ORDER BY created_at ASC`,
      [projectId],
    );
    return { data: r.rows.map((x) => this.ruleRow(x)) };
  }

  async updateRule(user: AuthedUser, ruleId: string, dto: DesignRuleDto) {
    this.assertAuthority(user, 'update an assignment rule');
    this.assertUuidId(ruleId, 'RULE_NOT_FOUND');
    const cur = await this.pool.query(`SELECT project_id, client_id, locked FROM design_rules dr
      LEFT JOIN design_projects_meta m ON m.project_id = dr.project_id
      WHERE dr.id = $1 AND dr.deleted_at IS NULL`, [ruleId]);
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'RULE_NOT_FOUND' });
    const campuses = await this.campusesFor(user);
    if (!campuses.includes(row.client_id)) throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE' });
    if (row.locked) throw new ForbiddenException({ code: 'PROJECT_LOCKED', message: 'This project is locked; raise a change request' });
    await this.validateRule(user, row.project_id, dto);
    await this.pool.query(
      `UPDATE design_rules SET design_id=$2, field=$3, op=$4, values=$5::jsonb, updated_at=now()
        WHERE id=$1 AND deleted_at IS NULL`,
      [ruleId, dto.designId, dto.field, dto.op, JSON.stringify(dto.values ?? [])],
    );
    await this.audit(user, 'design.rule.updated', `rule:${ruleId}`, row.client_id, {});
    const r = await this.pool.query(`SELECT id, design_id, field, op, values, created_at, updated_at FROM design_rules WHERE id=$1`, [ruleId]);
    return { data: this.ruleRow(r.rows[0]) };
  }

  async deleteRule(user: AuthedUser, ruleId: string) {
    this.assertAuthority(user, 'delete an assignment rule');
    this.assertUuidId(ruleId, 'RULE_NOT_FOUND');
    const cur = await this.pool.query(`SELECT project_id, client_id FROM design_rules WHERE id = $1 AND deleted_at IS NULL`, [ruleId]);
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'RULE_NOT_FOUND' });
    const campuses = await this.campusesFor(user);
    if (!campuses.includes(row.client_id)) throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE' });
    await this.pool.query(`UPDATE design_rules SET deleted_at = now() WHERE id = $1`, [ruleId]);
    await this.audit(user, 'design.rule.deleted', `rule:${ruleId}`, row.client_id, {});
    return { data: { id: ruleId, deleted: true } };
  }

  private ruleRow(x: any) {
    return { id: x.id, designId: x.design_id, field: x.field, op: x.op, values: x.values ?? [], createdAt: x.created_at, updatedAt: x.updated_at };
  }

  /** ── 5. GET /school/design-allocation?class= ────────────────────────── */
  async allocation(user: AuthedUser, cls?: string, projectId?: string) {
    this.assertReader(user);
    const campuses = await this.campusesFor(user);
    // selection(s) for the caller's campuses (optionally one project)
    let selWhere = `ds.active AND ds.client_id = ANY($1::uuid[])`;
    const selParams: any[] = [campuses];
    if (projectId) {
      this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
      selParams.push(projectId);
      selWhere += ` AND ds.project_id = $2`;
    }
    const sel = await this.pool.query(
      `SELECT ds.project_id, ds.design_id, ds.scope FROM design_selections ds WHERE ${selWhere}`, selParams,
    );
    let rulesWhere = `dr.deleted_at IS NULL AND dr.client_id = ANY($1::uuid[])`;
    const rulesParams: any[] = [campuses];
    if (projectId) {
      rulesParams.push(projectId);
      rulesWhere += ` AND dr.project_id = $2`;
    }
    const rules = await this.pool.query(
      `SELECT id, project_id, design_id, field, op, values FROM design_rules dr WHERE ${rulesWhere}`, rulesParams,
    );
    const selectionByProject = new Map<string, { designId: string; scope: any }>();
    for (const s of sel.rows) selectionByProject.set(s.project_id, { designId: s.design_id, scope: s.scope ?? {} });
    const rulesByProject = new Map<string, any[]>();
    for (const r of rules.rows) {
      if (!rulesByProject.has(r.project_id)) rulesByProject.set(r.project_id, []);
      rulesByProject.get(r.project_id)!.push(r);
    }

    let studentsQuery = `SELECT s.id, s.admission_no, s.full_name, s.roll_no, s.client_id, s.class_id,
                            c.name AS class_name, s.profile, s.custom_fields
                           FROM students s LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
                          WHERE s.deleted_at IS NULL AND s.client_id = ANY($1::uuid[])`;
    const params: any[] = [campuses];
    const students = await this.pool.query(studentsQuery, params);
    const projectIdForRules = projectId ?? (rules.rows[0]?.project_id ?? sel.rows[0]?.project_id ?? null);
    // `?class=` is matched in JS through normalizeClass/classMatches so
    // "10-A", "class 10a" and "X-A" all hit the stored "Class 10-A".
    const rowsInClass = cls ? students.rows.filter((s) => classMatches(s.class_name, cls)) : students.rows;
    // design names for the picker labels (tenant designs first)
    const designIds = [...new Set([
      ...sel.rows.map((s) => s.design_id),
      ...rules.rows.map((r) => r.design_id),
    ].filter(Boolean))] as string[];
    const designNames = new Map<string, string>();
    if (designIds.length) {
      const dn = await this.pool.query(`SELECT id, name FROM templates WHERE id = ANY($1::uuid[])`, [designIds]);
      for (const t of dn.rows) designNames.set(t.id, t.name);
    }

    const out: any[] = [];
    for (const s of rowsInClass) {
      const pRules = projectIdForRules ? (rulesByProject.get(projectIdForRules) ?? []) : [];
      const matches: any[] = [];
      for (const r of pRules) {
        if (await this.ruleMatches(r, s, s.client_id)) matches.push(r);
      }
      let designId: string | null = null;
      let source = 'Unassigned';
      let conflictWith: string[] = [];
      if (matches.length > 1) {
        source = 'Conflict';
        conflictWith = matches.map((m) => m.id);
      } else if (matches.length === 1) {
        designId = matches[0].design_id;
        source = 'Rule';
      } else {
        const selFor = projectIdForRules ? selectionByProject.get(projectIdForRules) : undefined;
        if (selFor) {
          designId = selFor.designId;
          source = 'Selection';
        }
      }
      out.push({
        studentId: s.id, name: s.full_name, admno: s.admission_no, class: s.class_name,
        designId, designName: designId ? (designNames.get(designId) ?? null) : null,
        source, conflictWith,
      });
    }
    return { data: out };
  }

  /** Rule match against a student's card-payload values (same mapping as card-payload). */
  private async ruleMatches(r: any, s: any, clientId: string): Promise<boolean> {
    const payload = await this.forms.buildStudentCardPayload(clientId, s);
    const valuesMap = new Map<string, unknown>();
    for (const f of payload.fields) valuesMap.set(f.key, f.value);
    for (const c of payload.custom) valuesMap.set(c.key ?? c.id, c.value);
    const v = valuesMap.get(r.field);
    const vals = (r.values ?? []) as string[];
    const blank = v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);
    const sv = String(v ?? '').trim();
    switch (r.op) {
      case 'has': return !blank;
      case 'empty': return blank;
      case 'neq': return vals.length === 1 && sv !== String(vals[0]);
      case 'eq': return vals.length === 1 && sv === String(vals[0]);
      case 'in': return vals.includes(sv);
      default: return false;
    }
  }

  /** ── 6. POST /school/design-projects/:id/validate ───────────────────── */
  async validateProject(user: AuthedUser, projectId: string) {
    this.assertAuthority(user, 'validate a project');
    const proj = await this.assertProjectInScope(user, projectId);
    const campuses = [proj.client_id];
    const sel = await this.pool.query(`SELECT design_id FROM design_selections WHERE project_id=$1 AND active`, [projectId]);
    const hasSelection = sel.rows.length > 0;
    const students = await this.pool.query(
      `SELECT s.id, s.client_id, s.class_id, c.name AS class_name, s.admission_no, s.full_name, s.roll_no, s.profile, s.custom_fields,
              (s.photo_asset_id IS NOT NULL OR EXISTS(SELECT 1 FROM photo_assets pa WHERE pa.match_key = s.id::text)) AS has_photo
         FROM students s LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.client_id = $1 AND s.deleted_at IS NULL`, [proj.client_id],
    );
    const alloc = await this.allocation(user, undefined, projectId);
    const byId = new Map<string, any>();
    for (const a of alloc.data) byId.set(a.studentId, a);
    let conflicts = 0; let unassigned = 0; let noPhoto = 0;
    const missingFields: string[] = [];
    for (const s of students.rows) {
      const a = byId.get(s.id);
      if (!a || !a.designId) unassigned++;
      if (a?.source === 'Conflict') conflicts++;
      const payload = await this.forms.buildStudentCardPayload(proj.client_id, s);
      for (const f of payload.fields) {
        if (f.required && (f.value === null || f.value === '')) missingFields.push(f.label);
      }
      if (!s.has_photo) noPhoto++;
    }
    const checks = [
      { key: 'no-default-design', label: 'At least one design selected for the project', pass: hasSelection, detail: hasSelection ? '' : 'No design selected' },
      { key: 'all-students-assigned', label: 'Every student has a design', pass: unassigned === 0, detail: `${unassigned} unassigned` },
      { key: 'no-conflicts', label: 'No student allocation conflicts', pass: conflicts === 0, detail: `${conflicts} conflicts` },
      { key: 'required-fields-present', label: 'All required Form Settings fields present', pass: missingFields.length === 0, detail: missingFields.join(', ') || '' },
      { key: 'photos-present', label: 'Every student has a photo', pass: noPhoto === 0, detail: `${noPhoto} missing photo` },
    ];
    return { data: { projectId, checks, allPass: checks.every((c) => c.pass) } };
  }

  /** ── 7. POST /school/design-projects/:id/lock ───────────────────────── */
  async lockProject(user: AuthedUser, projectId: string, dto: LockProjectDto) {
    this.assertAuthority(user, 'lock a project');
    const proj = await this.assertProjectInScope(user, projectId);
    const v = await this.validateProject(user, projectId);
    const confirmations = {
      source: dto?.confirmations?.source === true,
      photos: dto?.confirmations?.photos === true,
      layout: dto?.confirmations?.layout === true,
    };
    const failing: string[] = [];
    for (const c of v.data.checks) if (!c.pass) failing.push(c.key);
    for (const [k, on] of Object.entries(confirmations)) if (!on) failing.push(`confirm.${k}`);
    if (failing.length) {
      throw new BadRequestException({ code: 'LOCK_GATE_FAILED', message: 'Lock pre-conditions not met', failing });
    }
    const meta = await this.pool.query(
      `INSERT INTO design_projects_meta (project_id, client_id, locked, version, confirmations, locked_at, locked_by, updated_at)
       VALUES ($1, $2, TRUE, 1, $3::jsonb, now(), $4, now())
       ON CONFLICT (project_id) DO UPDATE
       SET locked = TRUE, version = design_projects_meta.version + 1, confirmations = EXCLUDED.confirmations,
           locked_at = now(), locked_by = EXCLUDED.locked_by, updated_at = now()
       RETURNING version`,
      [projectId, proj.client_id, JSON.stringify(confirmations), user.sub],
    );
    await this.audit(user, 'design.project.locked', `project:${projectId}`, proj.client_id, { version: meta.rows[0].version });
    return { data: { project_id: projectId, locked: true, version: meta.rows[0].version } };
  }

  /** ── 8. Change requests ─────────────────────────────────────────────── */
  async raiseChange(user: AuthedUser, dto: ChangeRequestDto) {
    this.assertReader(user);
    const proj = await this.assertProjectInScope(user, dto.projectId);
    if (!dto?.reason || String(dto.reason).trim().length < 3) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'reason is required (min 3 chars)' });
    }
    if (dto.designId) await this.designExists(user, dto.designId);
    const ins = await this.pool.query(
      `INSERT INTO design_change_requests (client_id, project_id, design_id, reason, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, status, created_at`,
      [proj.client_id, dto.projectId, dto.designId ?? null, String(dto.reason).trim(), user.sub],
    );
    await this.audit(user, 'design.change.raised', `project:${dto.projectId}`, proj.client_id, { change_id: ins.rows[0].id });
    return { data: { id: ins.rows[0].id, project_id: dto.projectId, status: ins.rows[0].status, created_at: ins.rows[0].created_at } };
  }

  async listChanges(user: AuthedUser, projectId?: string) {
    this.assertReader(user);
    const campuses = await this.campusesFor(user);
    const params: any[] = [campuses];
    let where = `dcr.client_id = ANY($1::uuid[])`;
    if (projectId) {
      this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
      params.push(projectId);
      where += ` AND dcr.project_id = $2`;
    }
    const r = await this.pool.query(
      `SELECT dcr.id, dcr.project_id, dcr.design_id, dcr.reason, dcr.status, dcr.decision_note,
              dcr.created_at, dcr.decided_at, cb.full_name AS created_by, db.full_name AS decided_by
         FROM design_change_requests dcr
         LEFT JOIN users cb ON cb.id = dcr.created_by
         LEFT JOIN users db ON db.id = dcr.decided_by
        WHERE ${where} ORDER BY dcr.created_at DESC`,
      params,
    );
    return { data: r.rows.map((x) => ({ ...x, status: normalizeChangeStatus(x.status) })) };
  }

  async decideChange(user: AuthedUser, id: string, dto: DecideChangeDto) {
    this.assertAuthority(user, 'decide a change request');
    this.assertUuidId(id, 'CHANGE_NOT_FOUND');
    if (dto?.decision !== 'approve' && dto?.decision !== 'reject') {
      throw new BadRequestException({ code: 'VALIDATION', message: "decision must be 'approve' or 'reject'" });
    }
    const row = await this.pool.query(`SELECT * FROM design_change_requests WHERE id = $1`, [id]);
    const c = row.rows[0];
    if (!c) throw new NotFoundException({ code: 'CHANGE_NOT_FOUND' });
    const campuses = await this.campusesFor(user);
    if (!campuses.includes(c.client_id)) throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE' });
    if (c.status !== 'pending') throw new BadRequestException({ code: 'ALREADY_DECIDED', message: 'This change request is already decided' });
    if (dto.decision === 'approve' && c.design_id) {
      // apply the approved design to the tenant-wide selection (unlock → reselect → lock)
      await this.pool.query(
        `INSERT INTO design_selections (client_id, project_id, design_id, scope, active, selected_by, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, TRUE, $5, now())
         ON CONFLICT (project_id) WHERE active
         DO UPDATE SET design_id = EXCLUDED.design_id, updated_at = now()`,
        [c.client_id, c.project_id, c.design_id, '{}', user.sub],
      );
    }
    await this.pool.query(
      `UPDATE design_change_requests SET status=$2, decision_note=$3, decided_by=$4, decided_at=now() WHERE id=$1`,
      [id, dto.decision === 'approve' ? 'approved' : 'rejected', dto.note ?? null, user.sub],
    );
    await this.audit(user, `design.change.${dto.decision}`, `change:${id}`, c.client_id, {});
    return { data: { id, status: dto.decision === 'approve' ? 'approved' : 'rejected' } };
  }

  /** ── 9. GET /school/design-history?projectId= ───────────────────────── */
  async history(user: AuthedUser, projectId?: string) {
    this.assertReader(user);
    const campuses = await this.campusesFor(user);
    const params: any[] = [campuses];
    let where = `ce.client_id = ANY($1::uuid[])`;
    if (projectId) {
      this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
      params.push(projectId);
      where += ` AND (ce.meta->>'projectId' = $2 OR ce.note ILIKE '%' || $2 || '%')`;
    }
    // design history: from audit_events (authoritative) + design_change_requests
    const audits = await this.pool.query(
      `SELECT ae.action, ae.target, ae.tenant, ae.created_at, u.full_name AS actor
         FROM audit_events ae LEFT JOIN users u ON u.id = ae.actor_id
        WHERE ae.action LIKE 'design.%' AND ae.tenant LIKE 'client:%'
          AND ae.tenant = ANY(SELECT 'client:' || c::text FROM unnest($1::uuid[]) c)
        ORDER BY ae.created_at DESC LIMIT 100`,
      [campuses],
    );
    const changes = await this.pool.query(
      `SELECT dcr.id, dcr.reason, dcr.status, dcr.created_at, cb.full_name AS actor
         FROM design_change_requests dcr LEFT JOIN users cb ON cb.id = dcr.created_by
        WHERE dcr.client_id = ANY($1::uuid[]) ORDER BY dcr.created_at DESC LIMIT 100`,
      [campuses],
    );
    const out: any[] = audits.rows.map((a) => ({
      at: a.created_at, actor: a.actor ?? '—', action: a.action.replace(/^design\./, ''), detail: `${a.action} · ${a.target}`,
    }));
    for (const ch of changes.rows) {
      out.push({ at: ch.created_at, actor: ch.actor ?? '—', action: `change.${normalizeChangeStatus(ch.status)}`, detail: ch.reason });
    }
    out.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    return { data: out.slice(0, 100) };
  }

  private async audit(user: AuthedUser, action: string, target: string, clientId: string, meta: Record<string, unknown>) {
    try {
      await this.pool.query(
        `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [user.sub, action, target, `client:${clientId}`, JSON.stringify(meta)],
      );
    } catch { /* audit is best-effort, never breaks the write */ }
  }

  /** ── 10. Proof-reading PDF (pdfkit, generated on demand) ────────────── */
  async proofReadingPdf(user: AuthedUser, projectId: string, cls?: string): Promise<Buffer> {
    const proj = await this.assertProjectInScope(user, projectId);
    // permission: authority → any class; teacher → own class only (403 other);
    // staff → read-only own scope (no class narrowing here, same as teacher)
    if (!this.isAuthority(user) && !(STUDIO_READER_ROLES as readonly string[]).includes(user?.role)) {
      throw new ForbiddenException({ code: 'NOT_AUTHORISED', message: 'You are not permitted to read proofs' });
    }
    if (user?.role === 'teacher' && cls) {
      const ok = await this.teacherOwnsClass(user, cls);
      if (!ok) throw new ForbiddenException({ code: 'CLASS_SCOPE', message: 'This class is not one of your assigned classes' });
    }

    const school = await this.pool.query(`SELECT id, name FROM clients WHERE id = $1`, [proj.client_id]);
    const schoolName = school.rows[0]?.name ?? 'School';
    const design = await this.pool.query(
      `SELECT t.name, t.id FROM design_selections ds JOIN templates t ON t.id = ds.design_id
        WHERE ds.project_id = $1 AND ds.active LIMIT 1`, [projectId],
    );
    const designName = design.rows[0]?.name ?? 'Design';
    const designColor = await this.designColor(design.rows[0]?.id);

    const students = await this.pool.query(
      `SELECT s.id, s.client_id, s.class_id, c.name AS class_name, s.admission_no, s.full_name, s.roll_no, s.profile, s.custom_fields
         FROM students s LEFT JOIN classes c ON c.id = s.class_id AND c.deleted_at IS NULL
        WHERE s.client_id = $1 AND s.deleted_at IS NULL
        ORDER BY c.name, s.full_name`,
      [proj.client_id],
    );
    // `?class=` normalization — "10-A" / "class 10a" / "X-A" ↔ stored "Class 10-A".
    const roster = cls ? students.rows.filter((s) => classMatches(s.class_name, cls)) : students.rows;

    // ── build the PDF (pdfkit) — uncompressed so the proof text is greppable ──
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, compress: false });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    let page = 1;
    for (const s of roster) {
      const payload = await this.forms.buildStudentCardPayload(proj.client_id, s);
      // `payload.fields` is already the Form Settings `show:true` set (hidden fields never reach it)
      const fields = payload.fields;
      doc.addPage();
      // header
      doc.fontSize(12).fillColor('#111').text(schoolName, { continued: false });
      doc.fontSize(9).fillColor('#666').text(`${designName} · Project ${projectId.slice(0, 8)} · ${s.class_name ?? ''} · ${new Date().toISOString().slice(0, 10)}`);
      doc.moveDown(0.4);
      // design color band
      doc.rect(40, 76, 515, 10).fill(designColor ?? '#315efb');
      // photo
      let photoY = 100;
      const photoBuf = await this.resolvePhoto(s.profile?.photo, s.id, proj.client_id);
      if (photoBuf) {
        try { doc.image(photoBuf, 40, photoY, { width: 90, height: 110 }); } catch { this.drawPhotoMissing(doc, 40, photoY); }
      } else {
        this.drawPhotoMissing(doc, 40, photoY);
      }
      // variable data (admno, name, rollNo, cls + Form Settings show:true fields)
      let y = 104;
      const x = 150;
      doc.fontSize(14).fillColor(designColor ?? '#315efb').text(s.full_name ?? '—', x, y);
      y += 24;
      doc.fontSize(10).fillColor('#111');
      doc.text(`Adm No: ${s.admission_no ?? '—'}`, x, y); y += 16;
      doc.text(`Class: ${s.class_name ?? '—'}`, x, y); y += 16;
      doc.text(`Roll No: ${s.roll_no ?? '—'}`, x, y); y += 20;
      for (const f of fields) {
        if (['admno', 'name', 'rollNo', 'cls', 'photo'].includes(f.key)) continue;
        const v = f.value === null || f.value === undefined || (typeof f.value === 'string' && f.value.trim() === '') ? '—' : String(f.value);
        doc.fontSize(9).fillColor('#333').text(`${f.label}: ${v}`, x, y);
        y += 14;
      }
      // footer page number
      doc.fontSize(8).fillColor('#999').text(`Page ${page}`, 40, 800, { align: 'right' });
      page++;
    }
    if (!roster.length) {
      doc.addPage();
      doc.fontSize(14).fillColor('#666').text('No students in this project / class');
    } else {
      // Machine-verifiable text layer: one index line per student (admno + name
      // + class) so the proof PDF is greppable for review tools and tests.
      doc.addPage();
      doc.fontSize(12).fillColor('#111').text(`${schoolName} — Proof index (${designName})`);
      doc.moveDown(0.3);
      doc.fontSize(9).fillColor('#333');
      for (const s of roster) {
        doc.text(`${s.admission_no ?? '—'}  ·  ${s.full_name ?? '—'}  ·  ${s.class_name ?? '—'}`);
      }
    }
    doc.end();
    return done;
  }

  private drawPhotoMissing(doc: any, x: number, y: number) {
    doc.rect(x, y, 90, 110).lineWidth(1).strokeColor('#ccc').stroke();
    doc.fontSize(9).fillColor('#999').text('PHOTO', x, y + 48, { width: 90, align: 'center' });
    doc.fontSize(8).fillColor('#bbb').text('MISSING', x, y + 62, { width: 90, align: 'center' });
  }

  /** Resolve a student photo to a buffer (data-URI / local file / photo_assets). */
  private async resolvePhoto(photo: unknown, studentId: string, clientId: string): Promise<Buffer | null> {
    const candidates: string[] = [];
    if (photo) {
      candidates.push(String(photo));
    } else {
      try {
        const r = await this.pool.query(
          `SELECT original_url, processed_url, thumbnail_url, temp_paths FROM photo_assets pa
            WHERE pa.match_key = $1
               OR pa.id = (SELECT s.photo_asset_id FROM students s
                            WHERE s.id::text = $1 AND s.photo_asset_id IS NOT NULL)
            ORDER BY (pa.id = (SELECT s2.photo_asset_id FROM students s2 WHERE s2.id::text = $1)) DESC,
                     processed_url IS NOT NULL DESC LIMIT 1`,
          [studentId],
        );
        if (r.rows[0]) {
          for (const k of ['processed_url', 'original_url', 'thumbnail_url']) if (r.rows[0][k]) candidates.push(String(r.rows[0][k]));
          if (Array.isArray(r.rows[0].temp_paths)) candidates.push(...r.rows[0].temp_paths.map((x: unknown) => String(x)));
        }
      } catch { /* no photo_assets table */ }
    }
    for (const p of candidates) {
      const buf = await this.readPhoto(p);
      if (buf) return buf;
    }
    return null;
  }

  private async readPhoto(p: string): Promise<Buffer | null> {
    if (!p) return null;
    if (p.startsWith('data:') && p.includes('base64,')) {
      try { return Buffer.from(p.split('base64,')[1], 'base64'); } catch { return null; }
    }
    if (/^https?:\/\//.test(p)) return null; // remote fetch not done (honest PHOTO MISSING)
    try {
      const fs = await import('fs');
      const path = await import('path');
      // `local://demo/abc.jpg` → uploads/demo/abc.jpg
      let rel = p.replace(/^local:\/\//, '');
      rel = rel.replace(/^demo\//, '');
      const abs = path.isAbsolute(p) ? p : path.join(process.cwd(), 'uploads', rel);
      if (fs.existsSync(abs)) return fs.readFileSync(abs);
    } catch { /* fall through */ }
    return null;
  }

  private async designColor(designId?: string): Promise<string | null> {
    if (!designId) return null;
    const r = await this.pool.query(
      `SELECT design_json->>'background' AS bg FROM template_versions WHERE template_id = $1 ORDER BY version DESC LIMIT 1`,
      [designId],
    );
    return r.rows[0]?.bg ?? null;
  }

  /** Teacher class-ownership check (own class only; class name normalized). */
  private async teacherOwnsClass(user: AuthedUser, cls: string): Promise<boolean> {
    const r = await this.pool.query(
      `SELECT c.name FROM user_classes uc JOIN classes c ON c.id = uc.class_id
        WHERE uc.user_id = $1 AND c.deleted_at IS NULL`,
      [user.sub],
    );
    return r.rows.some((x) => classMatches(x.name, cls));
  }
}
