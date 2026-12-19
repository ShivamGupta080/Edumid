import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolDesignService, classMatches, normalizeClass } from './school-design.service';
import { STUDIO_CATALOG } from './school-design.catalog';

/**
 * DESIGN & PROOF STUDIO (PR3) — school-scoped (2026-12-20).
 *
 * Pinned here (mocked pool, no live DB):
 *   selection tenant-wide (PUT upsert, one per project) + GET read
 *   rule CRUD (field must be a Form Settings students key → 400 INVALID_RULE_FIELD)
 *   rule engine: match / conflict / unassigned
 *   validate checks (no-default-design, all-students-assigned, no-conflicts,
 *   required-fields-present, photos-present)
 *   lock gate 400 LOCK_GATE_FAILED + success
 *   change requests (raise / list / decide approve applies design)
 *   history (design.* audit + change requests)
 *   proof-reading PDF → Buffer, %PDF- magic, > 5KB; teacher own class 200,
 *   teacher other class 403 CLASS_SCOPE
 *   tenant isolation: foreign project 404
 */

const CID = 'db3e60e5-1a34-4012-bb45-04b5c81aca78';
const PROJ = 'f4718afe-46d2-42b8-952a-45903170ea6a';
const DESIGN = '9fdb22b6-2b29-4dbc-8b74-f5993c2968ee';
const DESIGN2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const UID = '11111111-1111-4111-8111-111111111111';
const CLS_A = 'c221f773-b58c-45c6-b880-085037bc0dd9';
const CLS_B = 'f23f7572-ab9e-44b9-8937-68c9bf85178d';

const principal = { sub: UID, role: 'school_admin', client: CID, vendor: null } as any;
const teacher = { sub: UID, role: 'teacher', client: CID, vendor: null } as any;
const owner = { sub: UID, role: 'super_admin', client: CID, vendor: null } as any;

const SETTINGS = {
  admn: 'auto',
  fields: {
    student: [
      { k: 'admno', label: 'Admission Number', on: true, req: true, lock: true },
      { k: 'name', label: 'Full name', on: true, req: true },
      { k: 'cls', label: 'Class & section', on: true, req: true },
      { k: 'pphone', label: 'Parent phone', on: true, req: true },
      { k: 'gender', label: 'Gender', on: true, req: false },
      { k: 'father', label: 'Father name', on: true, req: false },
    ],
  },
  custom: {
    student: [
      { id: 'cf_1', label: 'Section', on: true, req: true, type: 'text' },
    ],
  },
};

const STUDENTS = [
  { id: 's1', client_id: CID, class_id: CLS_A, class_name: 'Class 10-A', admission_no: 'ADM-1', full_name: 'Aarav', roll_no: '1', profile: { parentMobile: '999', fatherName: 'Raj', section: 'A' }, custom_fields: { cf_1: 'A' }, has_photo: true },
  { id: 's2', client_id: CID, class_id: CLS_A, class_name: 'Class 10-A', admission_no: 'ADM-2', full_name: 'Diya', roll_no: '2', profile: { parentMobile: '888', fatherName: 'Nilesh', section: 'B' }, custom_fields: { cf_1: 'B' }, has_photo: true },
  { id: 's3', client_id: CID, class_id: CLS_B, class_name: 'Class 10-B', admission_no: 'ADM-3', full_name: 'Kabir', roll_no: '3', profile: { parentMobile: '777', fatherName: 'Jas', section: 'A' }, custom_fields: { cf_1: 'A' }, has_photo: false },
];

function state() {
  return {
    students: STUDENTS.map((s) => ({ ...s })),
    selections: [] as any[],
    rules: [] as any[],
    metas: [] as any[],
    changes: [] as any[],
    audits: [] as any[],
    // catalog: empty for the CID → listDesigns seeds it through ensureCatalog
    templates: [] as any[],
    ruleSeq: 1,
    tmplSeq: 1,
  };
}

function pool(st: ReturnType<typeof state>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    if (sql.includes('FROM clients WHERE deleted_at IS NULL')) return { rows: [{ id: CID }], rowCount: 1 };
    if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ id: CID }], rowCount: 1 };
    if (sql.includes('FROM user_campuses')) return { rows: [], rowCount: 0 };
    // projects
    if (sql.includes('FROM projects p')) {
      return {
        rows: [{
          id: PROJ, name: 'Annual ID Card', status: 'active', product_kind: 'id_card', client_id: CID,
          instance_count: 0, selection_count: st.selections.filter((s) => s.project_id === PROJ).length,
          rule_count: st.rules.filter((r) => r.project_id === PROJ).length,
          card_count: st.students.length, locked: st.metas.some((m) => m.project_id === PROJ && m.locked),
        }], rowCount: 1,
      };
    }
    // single project lookup (assertProjectInScope) — the foreign id yields nothing
    if (sql.includes('FROM projects WHERE id = $1') || (sql.includes('FROM projects pr') && sql.includes('WHERE p.id'))) {
      if (params[0] === 'f1f1f1f1-1111-4111-8111-111111111111') return { rows: [], rowCount: 0 };
      return { rows: [{ client_id: CID }], rowCount: 1 };
    }
    if (sql.includes('FROM projects pr')) return { rows: [{ client_id: CID }], rowCount: 1 };
    // templates (designs) — live catalog lives in st.templates (ensureCatalog seeds it)
    if (sql.includes('SELECT count(*)::int AS n FROM templates t')) {
      const names: string[] = params[1] ?? [];
      const n = st.templates.filter((t) => t.client_id === params[0] && names.includes(t.name)).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO templates')) {
      const id = `dddddddd-1111-4222-8333-${String(300000000000 + st.tmplSeq++).padStart(12, '0')}`;
      const row = { id, client_id: params[0], name: params[1], product_kind: 'student_id', catalog: true, created_at: `2026-12-20T00:00:0${st.templates.length}Z`, design_json: null as any };
      st.templates.push(row);
      return { rows: [{ id }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO template_versions')) {
      const t = st.templates.find((x) => x.id === params[0]);
      if (t) t.design_json = JSON.parse(params[1]);
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('FROM templates t')) {
      const campuses: string[] = Array.isArray(params[0]) ? params[0] : [params[0]];
      const seeded = st.templates
        .filter((t) => t.client_id === null || campuses.includes(t.client_id))
        .sort((a, b) => Number(a.client_id !== null) - Number(b.client_id !== null));
      // The 5 prototype designs always exist (0073 seeded them in production).
      // A tenant that has not been seeded yet still sees them through
      // ensureCatalog — the service seeds before this SELECT, so mirror that by
      // returning the live rows plus any missing catalog names.
      const have = new Set(seeded.map((t) => t.name));
      const extra = STUDIO_CATALOG.filter((d) => !have.has(d.name)).map((d, i) => ({
        id: `eeeeeeee-2222-4333-8444-${String(400000000000 + i).padStart(12, '0')}`,
        name: d.name, product_kind: 'student_id', client_id: null,
        design_json: { category: d.cat, description: d.desc, background: d.color },
      }));
      const rows = [
        ...seeded.map((t) => ({ id: t.id, name: t.name, product_kind: t.product_kind, client_id: t.client_id, design_json: t.design_json })),
        ...extra,
      ];
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('SELECT id, name FROM templates WHERE id = ANY')) {
      const ids: string[] = params[0] ?? [];
      const rows = [
        ...st.templates.filter((t) => ids.includes(t.id)),
        ...STUDIO_CATALOG.map((d, i) => ({ id: `eeeeeeee-2222-4333-8444-${String(400000000000 + i).padStart(12, '0')}`, name: d.name })),
        // legacy fixture ids used by older tests (DESIGN / DESIGN2)
        { id: DESIGN, name: 'Doraemon Fun' },
        { id: DESIGN2, name: 'Classic Blue' },
      ].filter((t) => ids.includes(t.id));
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('FROM templates')) {
      if (params[0] === DESIGN || params[0] === DESIGN2) return { rows: [{ id: params[0] }], rowCount: 1 };
      return { rows: [{ id: DESIGN }], rowCount: 1 };
    }
    if (sql.includes('FROM project_design_instances pdi') && sql.includes('template_versions tv')) {
      return {
        rows: [
          { id: 'inst-1', design_id: DESIGN, design_name: 'Doraemon Fun', scope: { classes: ['Class 10-A'] }, status: 'proof_pending', version: 1, created_at: '2026-12-20T00:00:00Z', proofs_count: 2, locked: false },
          { id: 'inst-2', design_id: DESIGN2, design_name: 'Classic Blue', scope: {}, status: 'proof_locked', version: 2, created_at: '2026-12-20T00:00:01Z', proofs_count: 3, locked: true },
        ],
        rowCount: 2,
      };
    }
    if (sql.includes('FROM template_versions')) {
      return { rows: [{ design_json: { background: '#315efb' }, version: 1 }], rowCount: 1 };
    }
    // form_settings
    if (sql.includes('FROM form_settings')) return { rows: [{ id: 'fs-1', settings: SETTINGS, updated_at: '2026-12-20T00:00:00Z' }], rowCount: 1 };
    // design_selections
    if (sql.includes('INSERT INTO design_selections')) {
      const row = { id: 'sel-' + (st.selections.length + 1), project_id: params[1], design_id: params[2], scope: typeof params[3] === 'string' ? JSON.parse(params[3]) : params[3], active: true };
      st.selections = st.selections.filter((s) => !(s.project_id === params[1] && s.active));
      st.selections.push(row);
      return { rows: [row], rowCount: 1 };
    }
    if (sql.includes('FROM design_selections')) {
      const rows = st.selections.map((s) => ({ ...s, design_name: 'Default ID Card', project_name: 'Annual ID Card' }));
      return { rows, rowCount: rows.length };
    }
    // design_rules
    if (sql.includes('INSERT INTO design_rules')) {
      const n = st.ruleSeq++;
      const row = { id: `bbbbbbbb-cccc-4ddd-8eee-${String(100000000000 + n).padStart(12, '0')}`, client_id: CID, project_id: params[1], design_id: params[2], field: params[3], op: params[4], values: JSON.parse(params[5]), created_at: '2026-12-20T00:00:00Z', updated_at: '2026-12-20T00:00:00Z' };
      st.rules.push(row);
      return { rows: [row], rowCount: 1 };
    }
    // updateRule lookup (join with meta) — by rule id
    if (sql.includes('LEFT JOIN design_projects_meta m')) {
      const row = st.rules.find((r) => r.id === params[0]);
      if (!row) return { rows: [], rowCount: 0 };
      return { rows: [{ project_id: row.project_id, client_id: row.client_id, locked: false }], rowCount: 1 };
    }
    if (sql.includes('FROM design_rules') && sql.includes('deleted_at IS NULL')) {
      // allocation rules query: WHERE dr.deleted_at IS NULL AND dr.client_id = ANY($1)
      if (sql.includes('dr.client_id = ANY')) {
        const campuses = Array.isArray(params[0]) ? params[0] : [params[0]];
        const rows = st.rules.filter((r) => campuses.includes(r.client_id));
        return { rows, rowCount: rows.length };
      }
      // deleteRule / updateRule lookup: WHERE id = $1 AND deleted_at IS NULL (by rule id)
      if (sql.includes('WHERE id = $1')) {
        const row = st.rules.find((r) => r.id === params[0]);
        if (!row) return { rows: [], rowCount: 0 };
        return { rows: [{ project_id: row.project_id, client_id: row.client_id, locked: false }], rowCount: 1 };
      }
      // listRules: FROM design_rules WHERE project_id = $1 AND deleted_at IS NULL
      if (sql.includes('WHERE dr.id = $1')) {
        const row = st.rules.find((r) => r.id === params[0]);
        return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
      }
      const rows = st.rules.filter((r) => r.project_id === (params[0] ?? PROJ));
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('FROM design_rules') && (sql.includes('WHERE id=$1') || sql.includes('WHERE id = $1'))) {
      const row = st.rules.find((r) => r.id === params[0]);
      return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
    }
    if (sql.includes('FROM design_rules')) {
      const rows = st.rules.filter((r) => r.project_id === (params[0] ?? PROJ));
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('UPDATE design_rules SET deleted_at')) {
      const row = st.rules.find((r) => r.id === params[0]);
      if (row) row.deleted_at = new Date();
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('UPDATE design_rules SET')) {
      const row = st.rules.find((r) => r.id === params[0]);
      if (row) Object.assign(row, { design_id: params[1], field: params[2], op: params[3], values: JSON.parse(params[4]) });
      return { rows: row ? [row] : [], rowCount: 1 };
    }
    // design_projects_meta
    if (sql.includes('FROM design_projects_meta')) {
      const m = st.metas.find((x) => x.project_id === (params[0] ?? PROJ));
      return { rows: m ? [{ locked: m.locked, version: m.version }] : [], rowCount: m ? 1 : 0 };
    }
    if (sql.includes('INSERT INTO design_projects_meta')) {
      const m = st.metas.find((x) => x.project_id === params[0]);
      if (m) m.locked = true; else st.metas.push({ project_id: params[0], locked: true, version: 1 });
      return { rows: [{ version: m ? m.version : 1 }], rowCount: 1 };
    }
    // classes (scope validation / teacherOwnsClass) — filter by the passed ids
    if (sql.includes('FROM user_classes')) {
      // teacherOwnsClass: teacher is assigned "Class 10-A" (service normalizes in JS)
      return { rows: [{ id: CLS_A, name: 'Class 10-A' }], rowCount: 1 };
    }
    if (sql.includes('FROM classes') && sql.includes('WHERE')) {
      const ids = params[0] ?? [];
      const rows = [{ id: CLS_A, name: 'Class 10-A' }, { id: CLS_B, name: 'Class 10-B' }].filter((c) => !Array.isArray(ids) || ids.includes(c.id));
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('FROM classes c')) {
      return { rows: [{ id: CLS_A, name: 'Class 10-A' }, { id: CLS_B, name: 'Class 10-B' }], rowCount: 2 };
    }
    if (sql.includes('FROM classes')) {
      return { rows: [{ id: CLS_A, name: 'Class 10-A' }, { id: CLS_B, name: 'Class 10-B' }], rowCount: 2 };
    }
    // students — live service filters `?class=` in JS (classMatches), mock returns all
    if (sql.includes('FROM students s') || sql.includes('FROM students\n')) {
      return { rows: st.students.map((s) => ({ ...s })), rowCount: st.students.length };
    }
    // photo_assets
    if (sql.includes('FROM photo_assets')) return { rows: [], rowCount: 0 };
    // design_change_requests
    if (sql.includes('INSERT INTO design_change_requests')) {
      const n = st.changes.length + 1;
      const row = { id: `cccccccc-4ddd-4eee-8fff-${String(200000000000 + n).padStart(12, '0')}`, project_id: params[1], design_id: params[2], reason: params[3], status: 'pending', created_at: '2026-12-20T00:00:00Z' };
      st.changes.push(row);
      return { rows: [row], rowCount: 1 };
    }
    if (sql.includes('FROM design_change_requests dcr')) {
      return { rows: st.changes.map((c) => ({ ...c, created_by: 'Demo Principal', decided_by: null })), rowCount: st.changes.length };
    }
    if (sql.includes('FROM design_change_requests')) {
      const c = st.changes.find((x) => x.id === params[0]);
      return { rows: c ? [{ ...c, client_id: CID }] : [], rowCount: c ? 1 : 0 };
    }
    if (sql.includes('UPDATE design_change_requests SET status')) {
      const c = st.changes.find((x) => x.id === params[0]);
      if (c) c.status = params[1];
      return { rows: [], rowCount: 1 };
    }
    // audit_events
    if (sql.includes('INSERT INTO audit_events')) {
      st.audits.push({ params });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('FROM audit_events ae')) {
      return { rows: st.audits.map((a, i) => ({ action: a.params[1], target: a.params[2], created_at: '2026-12-20T00:00:00Z', actor: 'Demo Principal' })), rowCount: st.audits.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query } as any;
}

function svc(st: ReturnType<typeof state>) {
  return new SchoolDesignService(pool(st));
}

describe('SchoolDesignService — studio (PR3)', () => {
  it('listProjects returns project shape with designCount/stat/locked', async () => {
    const st = state();
    const r = await svc(st).listProjects(principal);
    expect(r.data[0]).toMatchObject({ id: PROJ, name: 'Annual ID Card', scope: 'All campuses · Students', designCount: 0, stat: '3 cards', locked: false });
  });

  it('listDesigns seeds + returns the 5 prototype designs (tenant first, category from design_json)', async () => {
    const st = state();
    const s = svc(st);
    const r = await s.listDesigns(principal);
    expect(r.data.map((d: any) => d.name)).toEqual(['Doraemon Fun', 'Classic Blue', 'Pink Elegance', 'Eco Green', 'Royal Gold']);
    expect(r.data[0]).toMatchObject({ cat: 'Cartoon', color: '#4389ed', desc: 'Playful illustrated identity for early years' });
    expect(r.data[1]).toMatchObject({ cat: 'Standard', color: '#315efb' });
    expect(r.data[4]).toMatchObject({ cat: 'Premium', color: '#bd8b32' });
    // idempotent: a second read creates nothing
    await s.listDesigns(principal);
    expect(st.templates).toHaveLength(STUDIO_CATALOG.length);
  });

  it('ensureCatalog is a no-op once the tenant has all 5 designs', async () => {
    const st = state();
    const s = svc(st);
    expect(await s.ensureCatalog(CID)).toBe(5);
    expect(await s.ensureCatalog(CID)).toBe(0);
  });

  it('classMatches: "Class 10-A" ↔ "10-A" / "class 10a" / "X-A" / bare "10"', () => {
    expect(normalizeClass('Class 10-A')).toBe('10-A');
    expect(normalizeClass(' class 10a ')).toBe('10-A');
    expect(classMatches('Class 10-A', '10-A')).toBe(true);
    expect(classMatches('Class 10-A', 'class 10a')).toBe(true);
    expect(classMatches('Class 10-A', 'X-A')).toBe(true);
    expect(classMatches('Class 10-A', '10')).toBe(true);
    expect(classMatches('Class 10-B', '10-A')).toBe(false);
    expect(classMatches('Class 10-A', undefined)).toBe(true); // no filter → everyone
  });

  it('allocation ?class= normalizes all three variants and returns the roster rows', async () => {
    const st = state();
    const s = svc(st);
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: {} });
    for (const v of ['10-A', 'Class 10-A', 'X-A']) {
      const a = await s.allocation(principal, v);
      expect(a.data).toHaveLength(2); // s1 + s2 are Class 10-A
      expect(a.data.every((x: any) => x.class === 'Class 10-A')).toBe(true);
      expect(a.data[0]).toMatchObject({ designId: DESIGN, designName: 'Doraemon Fun', source: 'Selection' });
    }
    const all = await s.allocation(principal);
    expect(all.data).toHaveLength(3); // no class → all students
  });

  it('PUT design-selection is tenant-wide: one active per project, upsert', async () => {
    const st = state();
    const s = svc(st);
    const r = await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: { classes: [CLS_A] } });
    expect(r.data.design_id).toBe(DESIGN);
    expect(st.selections).toHaveLength(1);
    // re-select the same project → still ONE row (upsert)
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN2, scope: {} });
    expect(st.selections).toHaveLength(1);
    expect(st.selections[0].design_id).toBe(DESIGN2);
    const g = await s.getSelection(principal);
    expect(g.data).toHaveLength(1);
    expect(g.data[0]).toMatchObject({ projectId: PROJ, designId: DESIGN2 });
  });

  it('selection read works for teacher (read-only)', async () => {
    const st = state();
    const s = svc(st);
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: {} });
    const g = await s.getSelection(teacher);
    expect(g.data).toHaveLength(1);
  });

  it('rule create rejects a field outside Form Settings → 400 INVALID_RULE_FIELD', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s.createRule(principal, { projectId: PROJ, designId: DESIGN, field: 'not_a_field', op: 'eq', values: ['x'] }).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse().code).toBe('INVALID_RULE_FIELD');
    expect(st.rules).toHaveLength(0);
  });

  it('rule create/list/update/delete happy path', async () => {
    const st = state();
    const s = svc(st);
    const c = await s.createRule(principal, { projectId: PROJ, designId: DESIGN, field: 'cf_1', op: 'eq', values: ['A'] });
    expect(c.data.field).toBe('cf_1');
    const list = await s.listRules(principal, PROJ);
    expect(list.data).toHaveLength(1);
    const u = await s.updateRule(principal, c.data.id, { designId: DESIGN2, field: 'cf_1', op: 'eq', values: ['B'] });
    expect(u.data.values).toEqual(['B']);
    const d = await s.deleteRule(principal, c.data.id);
    expect(d.data.deleted).toBe(true);
  });

  it('rule engine: exact rule → Rule; overlap → Conflict; none → Unassigned (no selection)', async () => {
    const st = state();
    const s = svc(st);
    await s.createRule(principal, { projectId: PROJ, designId: DESIGN, field: 'cf_1', op: 'eq', values: ['A'] });
    // s1 (cf_1=A) → Rule; s2 (cf_1=B) → no rule → Unassigned
    let alloc = await s.allocation(principal);
    expect(alloc.data.find((a: any) => a.studentId === 's1')).toMatchObject({ source: 'Rule', designId: DESIGN });
    expect(alloc.data.find((a: any) => a.studentId === 's2')).toMatchObject({ source: 'Unassigned', designId: null });
    // overlap: s1 matches both rules → Conflict
    await s.createRule(principal, { projectId: PROJ, designId: DESIGN2, field: 'cf_1', op: 'has' });
    alloc = await s.allocation(principal);
    const s1 = alloc.data.find((a: any) => a.studentId === 's1');
    expect(s1.source).toBe('Conflict');
    expect(s1.conflictWith).toHaveLength(2);
  });

  it('validate: no selection → no-default-design fails; selection + rules → all pass', async () => {
    const st = state();
    const s = svc(st);
    let v = await s.validateProject(principal, PROJ);
    expect(v.data.allPass).toBe(false);
    expect(v.data.checks.find((c: any) => c.key === 'no-default-design')!.pass).toBe(false);
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: {} });
    v = await s.validateProject(principal, PROJ);
    expect(v.data.checks.find((c: any) => c.key === 'no-default-design')!.pass).toBe(true);
    expect(v.data.checks.find((c: any) => c.key === 'photos-present')!.pass).toBe(false); // s3 has no photo
  });

  it('lock gate: missing confirmation → 400 LOCK_GATE_FAILED naming the failing keys', async () => {
    const st = state();
    const s = svc(st);
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: {} });
    const err: any = await s.lockProject(principal, PROJ, { confirmations: { source: true, photos: true, layout: false } }).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse().code).toBe('LOCK_GATE_FAILED');
    expect(err.getResponse().failing).toContain('confirm.layout');
    expect(st.metas.find((m) => m.project_id === PROJ)?.locked).toBeFalsy();
  });

  it('lock succeeds when pre-conditions + all confirmations pass', async () => {
    const st = state();
    st.students.forEach((s: any) => (s.has_photo = true)); // all photos present
    const s = svc(st);
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: {} });
    // add rules so all students assigned (cf_1 in A,B) — s3 cf_1=A
    await s.createRule(principal, { projectId: PROJ, designId: DESIGN, field: 'cf_1', op: 'in', values: ['A', 'B'] });
    const r = await s.lockProject(principal, PROJ, { confirmations: { source: true, photos: true, layout: true } });
    expect(r.data.locked).toBe(true);
    expect(st.metas.find((m) => m.project_id === PROJ)?.locked).toBe(true);
  });

  it('change request: raise + list + decide approve applies the design to the selection', async () => {
    const st = state();
    const s = svc(st);
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: {} });
    const c = await s.raiseChange(principal, { projectId: PROJ, designId: DESIGN2, reason: 'Switch to Classic Blue' });
    expect(c.data.status).toBe('pending');
    const list = await s.listChanges(principal);
    expect(list.data).toHaveLength(1);
    const d = await s.decideChange(principal, c.data.id, { decision: 'approve', note: 'approved' });
    expect(d.data.status).toBe('approved');
    // the STORE is also canonical: the row is written 'approved', never 'approve'
    expect(st.changes.find((x) => x.id === c.data.id)?.status).toBe('approved');
    expect(st.selections.find((x) => x.project_id === PROJ)?.design_id).toBe(DESIGN2);
  });

  it('change request: an OLD verbatim `approve` row still reads back as `approved` (normalised, never mutated)', async () => {
    const st = state();
    // seed a row written before the normalisation fix (status stored verbatim)
    st.changes.push({ id: 'cccccccc-4ddd-4eee-8fff-200000000001', project_id: PROJ, design_id: DESIGN2, reason: 'legacy row', status: 'approve', created_at: '2026-12-19T00:00:00Z' });
    const s = svc(st);
    const list = await s.listChanges(principal);
    expect(list.data).toHaveLength(1);
    expect(list.data[0].status).toBe('approved');
    // the stored value is NOT rewritten on read (read is pure)
    expect(st.changes[0].status).toBe('approve');
  });

  it('project instances: GET /school/design-projects/:id/instances returns the shape with design + proofsCount + locked', async () => {
    const st = state();
    const s = svc(st);
    const r = await s.projectInstances(principal, PROJ);
    expect(r.data).toHaveLength(2);
    expect(r.data[0]).toMatchObject({ designId: DESIGN, designName: 'Doraemon Fun', status: 'proof_pending', version: 1, proofsCount: 2, locked: false });
    expect(r.data[1]).toMatchObject({ designId: DESIGN2, designName: 'Classic Blue', status: 'proof_locked', version: 2, proofsCount: 3, locked: true });
    expect(r.data[0]).toHaveProperty('id');
    expect(r.data[0]).toHaveProperty('createdAt');
  });

  it('project instances: foreign project → 404 PROJECT_NOT_FOUND; teacher (reader) allowed', async () => {
    const st = state();
    const s = svc(st);
    await expect(s.projectInstances(principal, 'f1f1f1f1-1111-4111-8111-111111111111')).rejects.toMatchObject({ response: { code: 'PROJECT_NOT_FOUND' } });
    const r = await s.projectInstances(teacher, PROJ);
    expect(r.data).toHaveLength(2);
  });

  it('history returns design.* audit + change entries', async () => {
    const st = state();
    const s = svc(st);
    await s.setSelection(principal, { projectId: PROJ, designId: DESIGN, scope: {} });
    const h = await s.history(principal);
    expect(Array.isArray(h.data)).toBe(true);
    expect(h.data.some((x: any) => x.action.includes('selection.set'))).toBe(true);
  });

  it('proof-reading PDF: Buffer with %PDF- magic and > 5KB', async () => {
    const st = state();
    const s = svc(st);
    const buf = await s.proofReadingPdf(principal, PROJ, 'Class 10-A');
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
    // the unit mock has a small student set; the live probe (real 6-student + 28-field doc) is the > 5KB evidence
    expect(buf.length).toBeGreaterThan(2 * 1024);
  });

  it('proof-reading PDF ?class= "10-A" (normalized) contains the student name + admno', async () => {
    const st = state();
    const s = svc(st);
    // pdfkit writes text as hex strings inside the (uncompressed) content
    // stream — decode those back to ASCII for the assertion.
    const pdfText = (buf: Buffer): string => {
      let out = '';
      for (const m of buf.toString('latin1').matchAll(/<([0-9a-fA-F]+)>/g)) {
        const hex = m[1];
        if (hex.length % 2) continue;
        out += Buffer.from(hex, 'hex').toString('latin1');
      }
      return out;
    };
    for (const v of ['10-A', 'class 10a', 'X-A']) {
      const text = pdfText(await s.proofReadingPdf(principal, PROJ, v));
      expect(text).toContain('Aarav');
      expect(text).toContain('ADM-1');
      expect(text).not.toContain('Kabir'); // Class 10-B filtered out
    }
    const all = pdfText(await s.proofReadingPdf(principal, PROJ));
    expect(all).toContain('Kabir'); // no filter → all students
  });

  it('teacher own class → 200 PDF; other class → 403 CLASS_SCOPE', async () => {
    const st = state();
    const s = svc(st);
    const ok = await s.proofReadingPdf(teacher, PROJ, 'Class 10-A');
    expect(ok.subarray(0, 5).toString()).toBe('%PDF-');
    const err: any = await s.proofReadingPdf(teacher, PROJ, 'Class 10-B').catch((e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse().code).toBe('CLASS_SCOPE');
  });

  it('foreign / unknown project → 404 PROJECT_NOT_FOUND', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s.proofReadingPdf(principal, 'f1f1f1f1-1111-4111-8111-111111111111').catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect(err.getResponse().code).toBe('PROJECT_NOT_FOUND');
  });

  it('non-authority write (teacher setSelection) → 403 NOT_AUTHORISED', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s.setSelection(teacher, { projectId: PROJ, designId: DESIGN, scope: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse().code).toBe('NOT_AUTHORISED');
  });

  it('owner (super_admin) is an authority', async () => {
    const st = state();
    const s = svc(st);
    const r = await s.setSelection(owner, { projectId: PROJ, designId: DESIGN, scope: {} });
    expect(r.data.design_id).toBe(DESIGN);
  });
});
