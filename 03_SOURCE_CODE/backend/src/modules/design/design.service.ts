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
import { AuthedUser } from '../../common/guards/auth.guard';
import { FormSettingsService } from '../forms/form-settings.service';
import {
  CreateDesignDto,
  PublishRevisionDto,
  CreateInstanceDto,
  UpdateMappingsDto,
  GenerateProofDto,
  CreateBatchDto,
  RaiseChangeDto,
  DecideChangeDto,
  EnqueueJobDto,
} from './design.dto';

/**
 * Reusable Design Library — 3-layer architecture (Design Studio VDP v1.0, spec §19).
 *
 * Layer 1 (master design) reuses the existing templates / template_versions tables
 * (0003 migration); Layer 2 (project instance snapshot) and Layer 3 (locked proof)
 * use the new tables from migration 0014_design_vdp.sql. The global field registry
 * (Zero-Mapping) is the single source of field identity. Tenant scope is enforced by
 * the ScopeGuard GUCs; every query here is scoped through the tenant columns.
 */
@Injectable()
export class DesignService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    /**
     * FORM SETTINGS — the tenant's single source of truth (owner ruling
     * 2026-12-19). Instance snapshots + proof/batch payload filters read it.
     * Optional so the existing specs that build the service with a pool keep
     * working; the module always injects the real service.
     */
    @Optional() private formSettings?: FormSettingsService,
  ) {}

  /** The Form Settings service, lazily built over the same pool (spec-friendly). */
  private get forms(): FormSettingsService {
    if (!this.formSettings) this.formSettings = new FormSettingsService(this.pool);
    return this.formSettings;
  }

  private require(cond: boolean, code: string, message?: string) {
    if (!cond) throw new ForbiddenException({ code, message: message ?? code });
  }

  /** Guard-FIRST malformed-id gate (D-29): a garbage/non-UUID id must 404 with the
   *  caller's OWN code BEFORE any pg query — pg `22P02` → 500 otherwise (empty-not-leak
   *  convention; byte-identical regex to the photos/docs-wallet/commission guards).
   *  The decorator-level scope/role 403 outranks this guard (no id-oracle). */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /** Platform (super_admin) callers bypass tenant filters — they are already
   *  subject to the ScopeGuard('platform')/isPlatform check. Mirrors the pattern
   *  used by the other vendor-scoped services. */
  private isPlatform(user: AuthedUser): boolean {
    return user.role === 'super_admin';
  }

  private async nextRevision(templateId: string): Promise<number> {
    const r = await this.pool.query(
      `SELECT COALESCE(MAX(version), 0) + 1 AS next FROM template_versions WHERE template_id = $1`,
      [templateId],
    );
    return Number(r.rows[0].next);
  }

  // ---------------- Layer 1 · master designs ----------------

  /** POST /api/designs — create a master design (client_id NULL = vendor/global master). */
  async createDesign(user: AuthedUser, dto: CreateDesignDto) {
    if (!dto?.name) throw new BadRequestException({ code: 'VALIDATION', message: 'name required' });
    const created = await this.pool.query(
      `INSERT INTO templates (client_id, name, product_kind, created_at)
       VALUES ($1, $2, $3, now()) RETURNING id, name, product_kind`,
      [user.client, dto.name, dto.product ?? 'id_card'],
    );
    const tpl = created.rows[0];
    const rev = await this.nextRevision(tpl.id);
    const v = await this.pool.query(
      `INSERT INTO template_versions (template_id, version, design_json, approved_at)
       VALUES ($1, $2, $3::jsonb, now()) RETURNING version`,
      [tpl.id, rev, JSON.stringify(dto.design_json ?? {})],
    );
    return { data: { template_id: tpl.id, name: tpl.name, version: v.rows[0].version } };
  }

  /** POST /api/designs/:id/revisions — new revision → publish (freeze, BR-073).
   *  Vendor-isolated: only the owner/servicing vendor of the template's client (or the
   *  shared global library, or platform) may publish — never another vendor's school
   *  design (C22). */
  async publishRevision(user: AuthedUser, id: string, dto: PublishRevisionDto) {
    this.assertUuidId(id, 'DESIGN_NOT_FOUND');
    const tpl = await this.pool.query(
      `SELECT t.id FROM templates t
       LEFT JOIN clients c ON c.id = t.client_id
       WHERE t.id = $1
         AND (t.client_id IS NULL OR $2::boolean OR c.owner_vendor_id = $3 OR c.servicing_vendor_id = $3)`,
      [id, this.isPlatform(user), user.vendor],
    );
    if (!tpl.rows.length) throw new NotFoundException({ code: 'DESIGN_NOT_FOUND' });
    const rev = await this.nextRevision(id);
    const v = await this.pool.query(
      `INSERT INTO template_versions (template_id, version, design_json, approved_at)
       VALUES ($1, $2, $3::jsonb, now()) RETURNING version`,
      [id, rev, JSON.stringify(dto.design_json ?? {})],
    );
    return { data: { template_id: id, version: v.rows[0].version } };
  }

  /** GET /api/designs — list tenant-scoped master designs + latest published revision.
   *  Vendor-scoped callers (vendor_admin / designer) see the shared global library
   *  plus designs for THEIR vendor's clients; client-scoped callers see the shared
   *  global library plus THEIR OWN client's designs — never another school's (C22).
   *  Platform Owner (super_admin) sees ALL; Super Principal sees its OWN campuses
   *  only (owner decision 2026-12-11 run 64). */
  async listDesigns(user: AuthedUser) {
    const campuses = await this.campusesFor(user);
    const rows = await this.pool.query(
      `SELECT t.id, t.name, t.product_kind, t.client_id,
              tv.version, tv.design_json, tv.approved_at
       FROM templates t
       JOIN LATERAL (
         SELECT version, design_json, approved_at FROM template_versions
         WHERE template_id = t.id ORDER BY version DESC LIMIT 1
       ) tv ON true
       WHERE (t.client_id IS NULL
              OR $3::boolean
              OR ($2::uuid IS NOT NULL AND t.client_id = $2)
              OR t.client_id = ANY($4::uuid[])
              OR ($2::uuid IS NULL AND $1::uuid IS NOT NULL AND t.client_id IN (
                    SELECT id FROM clients
                    WHERE owner_vendor_id = $1 OR servicing_vendor_id = $1)))
       ORDER BY t.created_at DESC`,
      [user.vendor, user.client, this.isPlatform(user), campuses],
    );
    return { data: rows.rows.map((r) => ({ id: r.id, name: r.name, product_kind: r.product_kind, version: r.version, design: r.design_json })) };
  }

  // ---------------- Layer 2 · project instances ----------------

  /** POST /api/projects/:pid/instances — use a design in a project (snapshot revision).
   *  The Form Settings snapshot is captured SERVER-SIDE from the school's current
   *  document (owner ruling 2026-12-19) so the instance pins the exact field set
   *  (show/required/locked) it was designed against — a later Form Settings edit
   *  never silently changes an instance. */
  async createInstance(user: AuthedUser, projectId: string, dto: CreateInstanceDto) {
    if (!dto?.template_design_id) throw new BadRequestException({ code: 'VALIDATION', message: 'template_design_id required' });
    this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
    this.assertUuidId(dto.template_design_id, 'TEMPLATE_NOT_FOUND');
    const tpl = await this.pool.query(
      `SELECT id, version FROM template_versions WHERE template_id = $1 ORDER BY version DESC LIMIT 1`,
      [dto.template_design_id],
    );
    if (!tpl.rows.length) throw new NotFoundException({ code: 'TEMPLATE_NOT_FOUND' });
    const proj = await this.pool.query(`SELECT client_id FROM projects WHERE id = $1 LIMIT 1`, [projectId]);
    if (!proj.rows.length) throw new NotFoundException({ code: 'PROJECT_NOT_FOUND' });
    const snapshot = proj.rows[0].client_id
      ? await this.forms.snapshot(proj.rows[0].client_id, 'students')
      : (dto.form_settings_snapshot ?? {});
    const inst = await this.pool.query(
      `INSERT INTO project_design_instances
         (project_id, template_version_id, source_revision, form_settings_snapshot, applicability, created_by)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)
       RETURNING id, status, source_revision`,
      [projectId, tpl.rows[0].id, tpl.rows[0].version,
       JSON.stringify(snapshot), JSON.stringify(dto.applicability ?? {}), user.sub],
    );
    return { data: { instance_id: inst.rows[0].id, status: inst.rows[0].status, source_revision: inst.rows[0].source_revision } };
  }

  /** PUT /api/instances/:id/mappings — stable field-ID mapping (upsert). */
  async updateMappings(user: AuthedUser, instanceId: string, dto: UpdateMappingsDto) {
    this.assertUuidId(instanceId, 'INSTANCE_NOT_FOUND');
    const inst = await this.pool.query(`SELECT id FROM project_design_instances WHERE id = $1`, [instanceId]);
    if (!inst.rows.length) throw new NotFoundException({ code: 'INSTANCE_NOT_FOUND' });
    const maps = Array.isArray(dto?.mappings) ? dto.mappings : [];
    for (const m of maps) {
      await this.pool.query(
        `INSERT INTO project_field_mappings (instance_id, template_field_key, project_field_key, match_source, status)
         VALUES ($1, $2, $3, $4, 'mapped')
         ON CONFLICT (instance_id, template_field_key)
         DO UPDATE SET project_field_key = EXCLUDED.project_field_key, match_source = EXCLUDED.match_source`,
        [instanceId, m.template_field_key, m.project_field_key, m.match_source ?? 'manual'],
      );
    }
    return { data: { instance_id: instanceId, mappings: maps.length } };
  }

  /** POST /api/instances/:id/proofs — generate a proof revision (render core DV1) + async render job.
   *  Form Settings gate (owner ruling 2026-12-19): the proof data is filtered
   *  through the instance's Form Settings snapshot — a `show:false` field never
   *  reaches the proof/job payload, and a shown `required:true` field without a
   *  value is an honest 400 VALIDATION naming the field. */
  async generateProof(user: AuthedUser, instanceId: string, dto: GenerateProofDto) {
    this.assertUuidId(instanceId, 'INSTANCE_NOT_FOUND');
    const inst = await this.pool.query(
      `SELECT pdi.id, pdi.status, pdi.template_version_id, pdi.form_settings_snapshot,
              p.client_id,
              tv.design_json, tv.version AS source_revision
       FROM project_design_instances pdi
       JOIN template_versions tv ON tv.id = pdi.template_version_id
       LEFT JOIN projects p ON p.id = pdi.project_id
       WHERE pdi.id = $1`,
      [instanceId],
    );
    if (!inst.rows.length) throw new NotFoundException({ code: 'INSTANCE_NOT_FOUND' });
    if (inst.rows[0].status === 'proof_locked') throw new ForbiddenException({ code: 'PROOF_LOCKED', message: 'Change requests only (A-32).' });
    const row = inst.rows[0];
    const entity = row.form_settings_snapshot?.entity === 'teachers' || row.form_settings_snapshot?.entity === 'staff'
      ? row.form_settings_snapshot.entity
      : 'students';
    const filtered = row.client_id
      ? await this.forms.filterPayload(
          row.client_id,
          entity,
          (dto.data_ref ?? {}) as Record<string, unknown>,
          row.form_settings_snapshot,
        )
      : { payload: (dto.data_ref ?? {}) as Record<string, unknown>, dropped: [] as string[], source: 'form_settings' as const };
    const rev = await this.pool.query(
      `SELECT COALESCE(MAX(revision), 0) + 1 AS next FROM design_proof_revisions WHERE instance_id = $1`,
      [instanceId],
    );
    const revision = Number(rev.rows[0].next);
    const proofJson = { design: row.design_json, data: filtered.payload, form_settings: { source: filtered.source, dropped: filtered.dropped } };
    const proof = await this.pool.query(
      `INSERT INTO design_proof_revisions (instance_id, revision, status, proof_json, data_ref, card_count)
       VALUES ($1, $2, 'generated', $3::jsonb, $4::jsonb, $5) RETURNING id, revision, status`,
      [instanceId, revision, JSON.stringify(proofJson), JSON.stringify(filtered.payload), dto.card_count ?? 0],
    );
    const proofId = proof.rows[0].id;
    // Deterministic render hash (DV1) — same core → same hash.
    const renderHash = this.hash(JSON.stringify(proofJson));
    await this.pool.query(
      `INSERT INTO proof_checksums (proof_id, core_version, render_hash, data_ref_hash)
       VALUES ($1, 'RDL-CORE-1.0', $2, $3)`,
      [proofId, renderHash, this.hash(JSON.stringify(filtered.payload))],
    );
    // Async render job (never blocks request).
    await this.pool.query(
      `INSERT INTO job_queue (job_type, payload, status) VALUES ('render_proof', $1::jsonb, 'queued')`,
      [JSON.stringify({ proof_id: proofId, instance_id: instanceId, data: filtered.payload })],
    );
    await this.pool.query(`UPDATE project_design_instances SET status = 'proof_pending' WHERE id = $1`, [instanceId]);
    return { data: { proof_id: proofId, revision, status: 'generated', render_hash: renderHash } };
  }

  /** POST /api/proofs/:id/lock — lock proof (RDL-013 gate: exactly-one, no conflict). */
  async lockProof(user: AuthedUser, proofId: string) {
    this.assertUuidId(proofId, 'PROOF_NOT_FOUND');
    const proof = await this.pool.query(
      `SELECT dpr.id, dpr.instance_id, dpr.status FROM design_proof_revisions dpr WHERE dpr.id = $1`,
      [proofId],
    );
    if (!proof.rows.length) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    const instId = proof.rows[0].instance_id;
    // RDL-013: exactly one design per record — any conflict blocks the lock.
    const conflict = await this.pool.query(
      `SELECT conflict_detected FROM design_assignment_rules WHERE instance_id = $1 AND conflict_detected = true LIMIT 1`,
      [instId],
    );
    if (conflict.rows.length) throw new ForbiddenException({ code: 'CONFLICT', message: 'Resolve allocation conflicts before locking (RDL-013).' });
    await this.pool.query(
      `UPDATE design_proof_revisions SET status = 'locked', locked_at = now(), locked_by = $2 WHERE id = $1`,
      [proofId, user.sub],
    );
    await this.pool.query(`UPDATE project_design_instances SET status = 'proof_locked' WHERE id = $1`, [instId]);
    return { data: { proof_id: proofId, status: 'locked', immutable: true } };
  }

  // ---------------- Production · print batches ----------------

  /** POST /api/batches — create a print batch (gated on a locked proof).
   *  Vendor-isolated: the proof must belong to the caller's vendor's school (C22). */
  async createBatch(user: AuthedUser, dto: CreateBatchDto) {
    if (!dto?.proof_id) throw new BadRequestException({ code: 'VALIDATION', message: 'proof_id required' });
    this.assertUuidId(dto.proof_id, 'PROOF_NOT_FOUND');
    const proof = await this.pool.query(
      `SELECT dpr.id, dpr.status FROM design_proof_revisions dpr
       JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
       JOIN projects p ON p.id = pdi.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE dpr.id = $1 AND ($2::boolean OR c.owner_vendor_id = $3 OR c.servicing_vendor_id = $3)`,
      [dto.proof_id, this.isPlatform(user), user.vendor],
    );
    if (!proof.rows.length) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    this.require(proof.rows[0].status === 'locked', 'PROOF_NOT_LOCKED', 'Print requires a locked proof (print gate).');
    const batchNo = 'BATCH-' + Date.now().toString().slice(-8);
    const batch = await this.pool.query(
      `INSERT INTO print_batches (proof_id, batch_no, sheet_count, card_count, checksum)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, batch_no, status`,
      [dto.proof_id, batchNo, dto.sheet_count ?? 0, dto.card_count ?? 0, null],
    );
    return { data: { batch_id: batch.rows[0].id, batch_no: batch.rows[0].batch_no, status: batch.rows[0].status } };
  }

  /** POST /api/batches/:id/release — release to production (after QC).
   *  Vendor-isolated: the batch must belong to the caller's vendor's school (C22). */
  async releaseBatch(user: AuthedUser, batchId: string) {
    this.assertUuidId(batchId, 'BATCH_NOT_FOUND');
    const batch = await this.pool.query(
      `SELECT pb.id FROM print_batches pb
       JOIN design_proof_revisions dpr ON dpr.id = pb.proof_id
       JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
       JOIN projects p ON p.id = pdi.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE pb.id = $1 AND ($2::boolean OR c.owner_vendor_id = $3 OR c.servicing_vendor_id = $3)`,
      [batchId, this.isPlatform(user), user.vendor],
    );
    if (!batch.rows.length) throw new NotFoundException({ code: 'BATCH_NOT_FOUND' });
    await this.pool.query(
      `UPDATE print_batches SET status = 'released', released_at = now(), qced_by = $2 WHERE id = $1`,
      [batchId, user.sub],
    );
    return { data: { batch_id: batchId, status: 'released' } };
  }

  // ---------------- Change control (post-lock) ----------------

  /** POST /api/designs/:id/change-requests — raise a change request (A-32, MSG-47).
   *  Vendor-isolated: the proof (via its instance/school) must belong to the caller's
   *  vendor — never a CR against another vendor's school proof (C22). */
  async raiseChange(user: AuthedUser, designId: string, dto: RaiseChangeDto) {
    if (!dto?.reason) throw new BadRequestException({ code: 'VALIDATION', message: 'reason required' });
    this.assertUuidId(designId, 'DESIGN_NOT_FOUND');
    const proof = await this.pool.query(
      `SELECT dpr.id FROM design_proof_revisions dpr
       JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
       JOIN projects p ON p.id = pdi.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE dpr.instance_id IN (
          SELECT id FROM project_design_instances WHERE template_version_id IN (
            SELECT id FROM template_versions WHERE template_id = $1))
         AND ($2::boolean OR c.owner_vendor_id = $3 OR c.servicing_vendor_id = $3)
       ORDER BY dpr.revision DESC LIMIT 1`,
      [designId, this.isPlatform(user), user.vendor],
    );
    if (!proof.rows.length) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    const cr = await this.pool.query(
      `INSERT INTO change_requests (proof_id, raised_by, reason, scope, status)
       VALUES ($1, $2, $3, $4, 'raised') RETURNING id, status`,
      [proof.rows[0].id, user.sub, dto.reason, dto.scope ?? 'design'],
    );
    return { data: { change_id: cr.rows[0].id, status: cr.rows[0].status } };
  }

  /** POST /api/change-requests/:id/decide — approve/reject (A-33, MSG-48); approve → new proof revision.
   *  Vendor-isolated: the CR must belong to the caller's vendor's school (C22); a foreign
   *  id is a 404 (empty-not-leak, never reveals existence). */
  async decideChange(user: AuthedUser, changeId: string, dto: DecideChangeDto) {
    this.assertUuidId(changeId, 'CHANGE_NOT_FOUND');
    const cr = await this.pool.query(
      `SELECT cr.id, cr.proof_id, cr.status FROM change_requests cr
       JOIN design_proof_revisions dpr ON dpr.id = cr.proof_id
       JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
       JOIN projects p ON p.id = pdi.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE cr.id = $1 AND ($2::boolean OR c.owner_vendor_id = $3 OR c.servicing_vendor_id = $3)`,
      [changeId, this.isPlatform(user), user.vendor],
    );
    if (!cr.rows.length) throw new NotFoundException({ code: 'CHANGE_NOT_FOUND' });
    const decision = dto?.decision;
    if (decision !== 'approve' && decision !== 'reject') throw new BadRequestException({ code: 'VALIDATION', message: "decision must be 'approve'|'reject'" });
    let newRev: number | null = null;
    if (decision === 'approve') {
      const inst = await this.pool.query(
        `SELECT instance_id FROM design_proof_revisions WHERE id = $1`,
        [cr.rows[0].proof_id],
      );
      const r = await this.pool.query(
        `SELECT COALESCE(MAX(revision), 0) + 1 AS next FROM design_proof_revisions WHERE instance_id = $1`,
        [inst.rows[0].instance_id],
      );
      newRev = Number(r.rows[0].next);
      await this.pool.query(
        `INSERT INTO design_proof_revisions (instance_id, revision, status, proof_json, card_count)
         SELECT instance_id, $2, 'generated', proof_json, card_count FROM design_proof_revisions WHERE id = $1`,
        [cr.rows[0].proof_id, newRev],
      );
      await this.pool.query(
        `UPDATE project_design_instances SET status = 'proof_pending' WHERE id = $1`,
        [inst.rows[0].instance_id],
      );
    }
    await this.pool.query(
      `UPDATE change_requests SET status = $2, decision_by = $3, decision_at = now(), new_proof_rev = $4 WHERE id = $1`,
      [changeId, decision === 'approve' ? 'approved' : 'rejected', user.sub, newRev],
    );
    return { data: { change_id: changeId, status: decision === 'approve' ? 'approved' : 'rejected', new_proof_rev: newRev } };
  }

  // ---------------- Read endpoints (vendor-side production/correction views) ----------------

  /** GET /api/batches — the caller's vendor production queue (print batches).
   *  Vendor-isolated: only batches whose proof belongs to the caller's vendor's school
   *  (or platform) — never another campus's queue (C22). Honest empty when none.
   *  Platform Owner sees ALL; Super Principal sees its OWN campuses (run 64). */
  async listBatches(user: AuthedUser) {
    const campuses = await this.campusesFor(user);
    const rows = await this.pool.query(
      `SELECT pb.id, pb.batch_no, pb.proof_id, pb.sheet_count, pb.card_count, pb.status, pb.created_at, pb.released_at
       FROM print_batches pb
       JOIN design_proof_revisions dpr ON dpr.id = pb.proof_id
       JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
       JOIN projects p ON p.id = pdi.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE ($1::boolean OR c.owner_vendor_id = $2 OR c.servicing_vendor_id = $2 OR c.id = ANY($3::uuid[]))
       ORDER BY pb.created_at DESC LIMIT 100`,
      [this.isPlatform(user), user.vendor, campuses],
    );
    return { data: rows.rows };
  }

  /** GET /api/change-requests — post-lock change control list for the caller's vendor.
   *  Vendor-isolated via the proof → instance → school → vendor chain (C22). Honest empty.
   *  Platform Owner sees ALL; Super Principal sees its OWN campuses (run 64). */
  async listChangeRequests(user: AuthedUser) {
    const campuses = await this.campusesFor(user);
    const rows = await this.pool.query(
      `SELECT cr.id, cr.proof_id, cr.raised_by, cr.reason, cr.scope, cr.status, cr.decision_by, cr.decision_at, cr.new_proof_rev
       FROM change_requests cr
       JOIN design_proof_revisions dpr ON dpr.id = cr.proof_id
       JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
       JOIN projects p ON p.id = pdi.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE ($1::boolean OR c.owner_vendor_id = $2 OR c.servicing_vendor_id = $2 OR c.id = ANY($3::uuid[]))
       ORDER BY cr.id DESC LIMIT 100`,
      [this.isPlatform(user), user.vendor, campuses],
    );
    return { data: rows.rows };
  }

  /** Super Principal readable campuses (user_campuses); null = platform Owner (no filter). */
  private async campusesFor(user: AuthedUser): Promise<string[] | null> {
    if (user.role === 'super_admin') return null;
    const res = await this.pool.query(
      `SELECT client_id FROM user_campuses WHERE user_id = $1`,
      [user.sub],
    );
    if (res.rows.length) return res.rows.map((r) => r.client_id);
    if (user.client) return [user.client];
    return [];
  }

  // ---------------- Designer app (BW3 · matrix DS1/DS2) ----------------

  /**
   * DS1 — GET /designer/proof-queue. The proofs of the caller VENDOR's schools
   * that are still awaiting review (`generated`, not rejected), oldest first.
   * Vendor-isolated through proof → instance → project → client →
   * owner_vendor_id (C22); the platform Owner sees all. `slaDueAt` is the
   * prototype's 48-hour review window from `created_at` — an honest derived
   * deadline (no SLA column exists), never a fake "on time" flag.
   */
  async designerProofQueue(user: AuthedUser) {
    if (!this.isDesignerVendor(user)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'The designer proof queue is for vendor roles (designer / vendor admin / main vendor)',
      });
    }
    const r = await this.pool.query(
      `SELECT dpr.id AS proof_id,
              t.name AS design_name,
              c.name AS school_name,
              dpr.revision AS version,
              dpr.status,
              dpr.created_at AS submitted_at,
              dpr.created_at + interval '48 hours' AS sla_due_at
         FROM design_proof_revisions dpr
         JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
         JOIN template_versions tv ON tv.id = pdi.template_version_id
         JOIN templates t ON t.id = tv.template_id
         JOIN projects p ON p.id = pdi.project_id
         JOIN clients c ON c.id = p.client_id
        WHERE dpr.status = 'generated'
          AND dpr.rejected_at IS NULL
          AND ($1::boolean OR c.owner_vendor_id = $2 OR c.servicing_vendor_id = $2)
        ORDER BY dpr.created_at ASC
        LIMIT 200`,
      [this.isPlatform(user), user.vendor],
    );
    return {
      data: r.rows.map((x: any) => ({
        proofId: x.proof_id,
        designName: x.design_name,
        schoolName: x.school_name,
        version: x.version,
        status: x.status,
        submittedAt: x.submitted_at,
        slaDueAt: x.sla_due_at,
      })),
      meta: { count: r.rows.length },
    };
  }

  /**
   * DS2 — POST /proofs/:id/review `{decision:'approve'|'reject', note?}`.
   *
   * NO new state machine: `approve` runs the SAME transition as
   * POST /api/proofs/:id/lock (RDL-013 conflict gate → status 'locked',
   * instance 'proof_locked'); `reject` mirrors the change-request decision
   * (status + decided-by + reason, instance back to `proof_pending`).
   * Vendor-isolated: a proof of another vendor's school → 404 (empty-not-leak).
   */
  async reviewProof(user: AuthedUser, proofId: string, dto: { decision?: string; note?: string }) {
    if (!this.isDesignerVendor(user)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Proof review is for vendor roles (designer / vendor admin / main vendor)',
      });
    }
    const decision = dto?.decision;
    if (decision !== 'approve' && decision !== 'reject') {
      throw new BadRequestException({ code: 'VALIDATION', message: "decision must be 'approve'|'reject'" });
    }
    this.assertUuidId(proofId, 'PROOF_NOT_FOUND');
    const proof = await this.pool.query(
      `SELECT dpr.id, dpr.instance_id, dpr.status, dpr.rejected_at
         FROM design_proof_revisions dpr
         JOIN project_design_instances pdi ON pdi.id = dpr.instance_id
         JOIN projects p ON p.id = pdi.project_id
         JOIN clients c ON c.id = p.client_id
        WHERE dpr.id = $1 AND ($2::boolean OR c.owner_vendor_id = $3 OR c.servicing_vendor_id = $3)`,
      [proofId, this.isPlatform(user), user.vendor],
    );
    if (!proof.rows.length) {
      throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    }
    const row = proof.rows[0];
    if (row.rejected_at) {
      throw new BadRequestException({ code: 'ALREADY_REJECTED', message: 'This proof was already rejected — a new revision must be generated' });
    }
    if (row.status === 'locked' || row.status === 'printed') {
      throw new BadRequestException({ code: 'ALREADY_LOCKED', message: 'This proof is already approved (locked)' });
    }

    if (decision === 'approve') {
      // Same gate + transition as lockProof() — RDL-013, one design per record.
      const conflict = await this.pool.query(
        `SELECT conflict_detected FROM design_assignment_rules WHERE instance_id = $1 AND conflict_detected = true LIMIT 1`,
        [row.instance_id],
      );
      if (conflict.rows.length) throw new ForbiddenException({ code: 'CONFLICT', message: 'Resolve allocation conflicts before locking (RDL-013).' });
      await this.pool.query(
        `UPDATE design_proof_revisions SET status = 'locked', locked_at = now(), locked_by = $2 WHERE id = $1`,
        [proofId, user.sub],
      );
      await this.pool.query(`UPDATE project_design_instances SET status = 'proof_locked' WHERE id = $1`, [row.instance_id]);
      return {
        data: { proofId, decision: 'approve', status: 'locked', immutable: true, note: dto.note ?? null },
      };
    }

    await this.pool.query(
      `UPDATE design_proof_revisions
          SET status = 'rejected', rejected_at = now(), rejected_by = $2, rejection_note = $3
        WHERE id = $1`,
      [proofId, user.sub, dto.note ?? null],
    );
    await this.pool.query(`UPDATE project_design_instances SET status = 'proof_pending' WHERE id = $1`, [row.instance_id]);
    return {
      data: { proofId, decision: 'reject', status: 'rejected', note: dto.note ?? null },
    };
  }

  /** Vendor-role gate for the designer surfaces (platform Owner bypasses). */
  private isDesignerVendor(user: AuthedUser): boolean {
    if (this.isPlatform(user)) return true;
    const roles = ['designer', 'vendor_admin', 'main_vendor', 'vendor_staff'];
    return !!user?.vendor && roles.includes(user?.role ?? '');
  }

  // ---------------- Background workers ----------------

  /** POST /api/jobs — enqueue a background job (bulk assign / render / print). */
  async enqueueJob(user: AuthedUser, dto: EnqueueJobDto) {
    if (!dto?.job_type) throw new BadRequestException({ code: 'VALIDATION', message: 'job_type required' });
    const job = await this.pool.query(
      `INSERT INTO job_queue (job_type, payload, status) VALUES ($1, $2::jsonb, 'queued') RETURNING id, status`,
      [dto.job_type, JSON.stringify(dto.payload ?? {})],
    );
    return { data: { job_id: job.rows[0].id, status: job.rows[0].status } };
  }

  private hash(s: string): string {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
}
