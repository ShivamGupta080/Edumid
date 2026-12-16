import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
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

  /** Create a template and its first (draft) version. */
  async createTemplate(user: AuthedUser, clientId: string, dto: CreateTemplateDto) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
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

  /** List templates for a client (with latest version). */
  async list(user: AuthedUser, clientId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: [] };
    if (!(await this.assertClient(user, clientId))) return { data: [] };
    const res = await this.pool.query(
      `SELECT t.id, t.name, t.product_kind,
              (SELECT MAX(version) FROM template_versions tv WHERE tv.template_id = t.id) AS latest_version
       FROM templates t WHERE t.client_id = $1 ORDER BY t.created_at DESC`,
      [clientId],
    );
    return { data: res.rows };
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
}
export interface CreateProofDto { version?: number; watermarked_pdf_url?: string; }
export interface ReviewProofDto { decision?: string; tags?: Record<string, unknown>; remarks?: string; }
