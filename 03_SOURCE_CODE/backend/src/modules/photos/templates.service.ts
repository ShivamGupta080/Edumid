import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * M4 — templates + immutable approved versions + proofs (PRS §17, C8/C81/C36).
 * Approved template versions are immutable (history preserved). A proof goes
 * draft → sent → approved | changes_requested; reviews are append-only records.
 */
@Injectable()
export class TemplatesService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * Create a template and its first (draft) version.
   *
   * Two ways to "assign a template to a school" (screen 11 Templates):
   *   1. `{ name, design_json }` — brand-new layout authored for this school.
   *   2. `{ template_id }` — assign an EXISTING template from the vendor library
   *      (a global `client_id IS NULL` row or one of this vendor's own schools'
   *      templates): the school receives its OWN copy at v1 draft, so later edits
   *      never mutate the source (BR-073: approved versions never change).
   */
  async createTemplate(user: AuthedUser, clientId: string, dto: CreateTemplateDto) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });

    if (dto.template_id) {
      return this.assignExistingTemplate(user, clientId, dto);
    }

    if (!dto.name || !dto.design_json) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'name and design_json required' });
    }
    const t = await this.pool.query(
      `INSERT INTO templates (client_id, name, product_kind) VALUES ($1,$2,$3) RETURNING id, name`,
      [clientId, dto.name, dto.product_kind ?? 'id_card'],
    );
    const templateId = t.rows[0].id;
    const v = await this.pool.query(
      `INSERT INTO template_versions (template_id, version, design_json) VALUES ($1,1,$2) RETURNING version`,
      [templateId, JSON.stringify(dto.design_json)],
    );
    return { data: { template_id: templateId, name: t.rows[0].name, version: v.rows[0].version } };
  }

  /** Assign a library template to a school = give the school its own v1 copy. */
  private async assignExistingTemplate(user: AuthedUser, clientId: string, dto: CreateTemplateDto) {
    this.assertUuidId(dto.template_id as string, 'TEMPLATE_NOT_FOUND');
    const src = await this.pool.query(
      `SELECT t.name, t.product_kind, tv.design_json
       FROM templates t JOIN template_versions tv ON tv.template_id = t.id
       WHERE t.id = $1
         AND (t.client_id IS NULL OR t.client_id IN
              (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2))
       ORDER BY tv.version DESC LIMIT 1`,
      [dto.template_id, user.vendor],
    );
    if (!src.rows.length) throw new NotFoundException({ code: 'TEMPLATE_NOT_FOUND' });
    const name = dto.name ?? (src.rows[0].name as string);
    const t = await this.pool.query(
      `INSERT INTO templates (client_id, name, product_kind) VALUES ($1,$2,$3) RETURNING id, name`,
      [clientId, name, dto.product_kind ?? src.rows[0].product_kind ?? 'id_card'],
    );
    const templateId = t.rows[0].id;
    const v = await this.pool.query(
      `INSERT INTO template_versions (template_id, version, design_json) VALUES ($1,1,$2) RETURNING version`,
      [templateId, JSON.stringify(src.rows[0].design_json ?? {})],
    );
    return {
      data: {
        template_id: templateId,
        name: t.rows[0].name,
        version: v.rows[0].version,
        assigned_from: dto.template_id,
      },
    };
  }

  /**
   * List templates for a client (with latest version).
   *
   * Screen 11 (sub-vendor console "Template library") columns are
   * Template | Latest | Approved versions | Used by | Status, so every row also
   * carries `approved_versions`, `latest_label` ('v3' / 'v3 draft'), `status`
   * and the real `used_by` set (project_design_instances → projects). Nothing is
   * invented: a template with no instance renders `used_by: []`.
   */
  async list(user: AuthedUser, clientId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: [] };
    if (!(await this.assertClient(user, clientId))) return { data: [] };
    const res = await this.pool.query(
      `SELECT t.id, t.name, t.product_kind,
              (SELECT MAX(tv.version) FROM template_versions tv WHERE tv.template_id = t.id) AS latest_version,
              COALESCE((SELECT json_agg(tv.version ORDER BY tv.version)
                        FROM template_versions tv
                        WHERE tv.template_id = t.id AND tv.approved_at IS NOT NULL), '[]'::json) AS approved_versions,
              (SELECT tv.approved_at FROM template_versions tv
               WHERE tv.template_id = t.id ORDER BY tv.version DESC LIMIT 1) AS latest_approved_at,
              (SELECT tv.design_json FROM template_versions tv
               WHERE tv.template_id = t.id ORDER BY tv.version DESC LIMIT 1) AS latest_design_json
       FROM templates t WHERE t.client_id = $1 ORDER BY t.created_at DESC`,
      [clientId],
    );
    const uses = await this.pool.query(
      `SELECT tv.template_id, p.id AS project_id, p.name AS project_name,
              c.name AS client_name, tv.version
       FROM project_design_instances pdi
       JOIN template_versions tv ON tv.id = pdi.template_version_id
       JOIN templates t ON t.id = tv.template_id
       JOIN projects p ON p.id = pdi.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE t.client_id = $1
       ORDER BY p.name`,
      [clientId],
    );
    const usedBy = new Map<string, any[]>();
    for (const r of uses.rows as any[]) {
      const arr = usedBy.get(r.template_id) ?? [];
      arr.push({ project_id: r.project_id, project_name: r.project_name, client_name: r.client_name, version: r.version });
      usedBy.set(r.template_id, arr);
    }
    return { data: res.rows.map((r: any) => this.shapeTemplateRow(r, usedBy.get(r.id) ?? [])) };
  }

  /**
   * Screen 11 row shape. `orientation` / `fields_count` are read out of the
   * latest `design_json` when it carries them, honest null otherwise (the
   * prototype's sub-line "Vertical · photo, QR, blood group" is design meta the
   * tenant has not stored — it renders `—`, never a sample string).
   */
  private shapeTemplateRow(r: any, usedBy: any[]) {
    const latest = r.latest_version == null ? null : Number(r.latest_version);
    const approved = (Array.isArray(r.approved_versions) ? r.approved_versions : []).map(Number);
    const isDraft = latest != null && r.latest_approved_at == null;
    const design = r.latest_design_json ?? null;
    return {
      id: r.id,
      name: r.name,
      product_kind: r.product_kind,
      latest_version: latest,
      latest_label: latest == null ? null : `v${latest}${isDraft ? ' draft' : ''}`,
      approved_versions: approved,
      approved_label: approved.length ? approved.map((v) => `v${v}`).join(', ') : null,
      status: latest == null ? 'empty' : isDraft ? 'draft' : 'approved',
      orientation: typeof design?.orientation === 'string' ? design.orientation : null,
      fields_count: Array.isArray(design?.fields) ? design.fields.length : null,
      used_by: usedBy,
      used_by_count: usedBy.length,
    };
  }

  /**
   * PATCH — update a school's template assignment.
   *
   * `name` / `product_kind` rename the assignment. `design_json` is an EDIT, and
   * per BR-073 (the prototype's own "Versions" note) any edit makes a NEW draft
   * version: the previously approved version stays untouched.
   */
  async updateTemplate(user: AuthedUser, clientId: string, templateId: string, dto: UpdateTemplateDto) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    const current = await this.getScopedTemplate(clientId, templateId);
    if (!current) throw new NotFoundException({ code: 'TEMPLATE_NOT_FOUND' });

    const wantsName = dto.name !== undefined;
    const wantsKind = dto.product_kind !== undefined;
    const wantsDesign = dto.design_json !== undefined;
    if (!wantsName && !wantsKind && !wantsDesign) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'name, product_kind or design_json required' });
    }
    if (wantsName && !String(dto.name).trim()) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'name must not be empty' });
    }

    let name = current.name as string;
    let product_kind = current.product_kind as string;
    if (wantsName || wantsKind) {
      const upd = await this.pool.query(
        `UPDATE templates SET name = COALESCE($2, name), product_kind = COALESCE($3, product_kind)
         WHERE id = $1 AND client_id = $4 RETURNING name, product_kind`,
        [templateId, wantsName ? dto.name : null, wantsKind ? dto.product_kind : null, clientId],
      );
      if (!upd.rows.length) throw new NotFoundException({ code: 'TEMPLATE_NOT_FOUND' });
      name = upd.rows[0].name;
      product_kind = upd.rows[0].product_kind;
    }

    let version: number | null = null;
    if (wantsDesign) {
      const v = await this.pool.query(
        `INSERT INTO template_versions (template_id, version, design_json)
         SELECT $1, COALESCE(MAX(version), 0) + 1, $2 FROM template_versions WHERE template_id = $1
         RETURNING version`,
        [templateId, JSON.stringify(dto.design_json)],
      );
      version = v.rows.length ? Number(v.rows[0].version) : null;
    }
    return { data: { template_id: templateId, name, product_kind, version } };
  }

  /**
   * DELETE — remove a template from a school.
   *
   * Refused with 409 TEMPLATE_IN_USE while any project design instance is built
   * on one of its versions (removing it would orphan a live proof/print source).
   * Otherwise the versions and the gallery metadata row go first (both are FKs
   * onto `templates` with no ON DELETE), then the template itself.
   */
  async deleteTemplate(user: AuthedUser, clientId: string, templateId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    const current = await this.getScopedTemplate(clientId, templateId);
    if (!current) throw new NotFoundException({ code: 'TEMPLATE_NOT_FOUND' });

    const used = await this.pool.query(
      `SELECT 1 FROM project_design_instances pdi
       JOIN template_versions tv ON tv.id = pdi.template_version_id
       WHERE tv.template_id = $1 LIMIT 1`,
      [templateId],
    );
    if (used.rowCount) {
      throw new ConflictException({
        code: 'TEMPLATE_IN_USE',
        message: 'Template is used by a project design instance; archive the project instead',
      });
    }
    await this.pool.query(`DELETE FROM template_gallery_meta WHERE design_id = $1`, [templateId]);
    await this.pool.query(`DELETE FROM template_versions WHERE template_id = $1`, [templateId]);
    const del = await this.pool.query(`DELETE FROM templates WHERE id = $1 AND client_id = $2 RETURNING id`, [
      templateId,
      clientId,
    ]);
    if (!del.rows.length) throw new NotFoundException({ code: 'TEMPLATE_NOT_FOUND' });
    return { data: { template_id: del.rows[0].id, deleted: true } };
  }

  /**
   * Approve a version — freezes design_json (immutable thereafter, C8/C81).
   * Re-approving the same version is a no-op; changes require a new version.
   */
  async approveVersion(user: AuthedUser, templateId: string, version: number) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertTemplateAccess(user, templateId))) throw new NotFoundException({ code: 'TEMPLATE_NOT_FOUND' });
    const res = await this.pool.query(
      `UPDATE template_versions SET approved_at = now()
       WHERE template_id = $1 AND version = $2 AND approved_at IS NULL
       RETURNING id, version, approved_at`,
      [templateId, version],
    );
    if (!res.rows.length) {
      // already approved (immutable) or not found
      const existing = await this.pool.query(
        `SELECT approved_at FROM template_versions WHERE template_id = $1 AND version = $2`,
        [templateId, version],
      );
      if (existing.rows.length && existing.rows[0].approved_at) {
        throw new BadRequestException({ code: 'IMMUTABLE', message: 'Version already approved and immutable' });
      }
      throw new NotFoundException({ code: 'VERSION_NOT_FOUND' });
    }
    return { data: res.rows[0] };
  }

  /** Create a proof (draft) for a project. */
  async createProof(user: AuthedUser, projectId: string, dto: CreateProofDto) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertProjectAccess(user, projectId))) throw new NotFoundException({ code: 'PROJECT_NOT_FOUND' });
    const res = await this.pool.query(
      `INSERT INTO proofs (project_id, version, status, watermarked_pdf_url)
       VALUES ($1,$2,'draft',$3) RETURNING id, status`,
      [projectId, dto.version ?? 1, dto.watermarked_pdf_url ?? null],
    );
    return { data: res.rows[0] };
  }

  /** Record a proof review decision (approved | changes_requested) — append-only. */
  async reviewProof(user: AuthedUser, proofId: string, dto: ReviewProofDto) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    const proof = await this.getScopedProof(user, proofId);
    if (!proof) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    const decision = dto.decision ?? '';
    if (!['approved', 'changes_requested'].includes(decision)) {
      throw new BadRequestException({ code: 'BAD_DECISION' });
    }
    await this.pool.query(
      `INSERT INTO proof_reviews (proof_id, reviewer_id, decision, tags, remarks)
       VALUES ($1,$2,$3,$4,$5)`,
      [proofId, user.sub, dto.decision, JSON.stringify(dto.tags ?? {}), dto.remarks ?? null],
    );
    const newStatus = dto.decision === 'approved' ? 'approved' : 'changes_requested';
    await this.pool.query(`UPDATE proofs SET status = $2, updated_at = now() WHERE id = $1`, [proofId, newStatus]);
    return { data: { proof_id: proofId, status: newStatus } };
  }

  /**
   * A garbage / non-UUID `:id` must 404 BEFORE it reaches `WHERE id = $1`; a
   * raw id raises pg `22P02 invalid input syntax for type uuid` → HTTP 500.
   * Mirrors the photos.service (D-27) / docs-wallet / commission `assertUuidId`
   * (guard-first). Throws the caller's OWN not-found code. Scope/role (the
   * vendor 403) outranks this 404 — no id-oracle. Tenant scoping untouched.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /**
   * D-95: `@RequireScope('vendor')` is NOT vendor-only. `ScopeGuard` resolves
   * the `vendor` claim from `users.owner_vendor_id`, and every D-021-provisioned
   * school login carries its school's owner_vendor_id AS that claim — so a
   * student / parent / teacher token satisfied the scope and this service then
   * scoped to `user.vendor`, which for a school token is its OWN school. A
   * caller carrying a CLIENT claim is school-side and is refused here, BEFORE
   * any query; `super_admin` (platform) bypasses.
   */
  private assertVendorSide(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (user?.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'This surface is vendor-side only (ID-card templates/proofs); school accounts use their own school endpoints',
      });
    }
  }

  private async assertClient(user: AuthedUser, clientId: string) {
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    return res.rowCount === 1;
  }
  private async assertTemplateAccess(user: AuthedUser, templateId: string) {
    this.assertUuidId(templateId, 'TEMPLATE_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT 1 FROM templates WHERE id = $1 AND client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [templateId, user.vendor],
    );
    return res.rowCount === 1;
  }
  /**
   * A template must belong to THIS school (`client_id = :clientId`), which is
   * already proven vendor-reachable by `assertClient` — so the pair cannot leak
   * another tenant's template. Garbage id 404s before pg (no `22P02` → 500).
   */
  private async getScopedTemplate(clientId: string, templateId: string) {
    this.assertUuidId(templateId, 'TEMPLATE_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT t.id, t.name, t.product_kind FROM templates t WHERE t.id = $1 AND t.client_id = $2`,
      [templateId, clientId],
    );
    return res.rows[0] ?? null;
  }
  private async assertProjectAccess(user: AuthedUser, projectId: string) {
    this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT 1 FROM projects WHERE id = $1 AND client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [projectId, user.vendor],
    );
    return res.rowCount === 1;
  }
  private async getScopedProof(user: AuthedUser, proofId: string) {
    this.assertUuidId(proofId, 'PROOF_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT p.id FROM proofs p JOIN projects pr ON pr.id = p.project_id
       WHERE p.id = $1 AND pr.client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [proofId, user.vendor],
    );
    return res.rows[0] ?? null;
  }
}

export interface CreateTemplateDto {
  name?: string;
  product_kind?: string;
  design_json?: Record<string, unknown>;
  /** Assign an EXISTING library template to the school (copy at v1 draft). */
  template_id?: string;
}
export interface UpdateTemplateDto {
  name?: string;
  product_kind?: string;
  /** Any design edit makes a NEW draft version (BR-073); approved versions stay frozen. */
  design_json?: Record<string, unknown>;
}
export interface CreateProofDto { version?: number; watermarked_pdf_url?: string; }
export interface ReviewProofDto { decision?: string; tags?: Record<string, unknown>; remarks?: string; }
