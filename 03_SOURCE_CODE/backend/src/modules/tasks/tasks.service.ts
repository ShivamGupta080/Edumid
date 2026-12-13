import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import {
  CreateTaskDto,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskPriority,
  TaskStatus,
  UpdateTaskDto,
} from './tasks.dto';

/**
 * Roles holding school-wide (Principal-level) task visibility (C51): school_admin
 * IS the campus Principal (existing convention), super_principal / admin are
 * platform oversight, vice_principal is delegated school authority. Together with
 * ANY caller carrying a `client` claim they form the client scope. These roles
 * see ONLY `client_visible` milestones / pending actions — never internal tasks.
 */
const SCHOOL_WIDE_ROLES = new Set(['school_admin', 'super_principal', 'vice_principal', 'admin']);

/**
 * Project tasks + C51 client visibility (PRS §3.8 C51, §14.12).
 *
 * C51 is enforced HERE, server-side, on the token role/claims — never trusted
 * from the frontend:
 *
 *  • SCHOOL scope (caller has a `client` claim — Principal / authorised school
 *    user): sees ONLY tasks with client_visible = TRUE (milestones, progress,
 *    pending actions that need THEM). Internal Vendor tasks, staff assignments,
 *    discussions and confidential `notes` stay HIDDEN — `notes` is always
 *    projected as null for this scope (defence in depth on top of the WHERE).
 *
 *  • VENDOR scope (caller has a `vendor` claim — Main Vendor / Sub Vendor /
 *    vendor staff): sees the INTERNAL tasks assigned to their vendor org
 *    (assigned_to_vendor_id = their vendor id), notes included (they are the
 *    internal party).
 *
 *  • SUPER ADMIN (role === 'super_admin'): sees everything.
 *
 * TENANT ISOLATION: client_id always resolves from the VERIFIED token for a
 * school caller (never a body/query id, C59/C-1 empty-not-leak). A foreign or
 * non-visible task id resolves to nothing in the caller's own scope and returns
 * 404 — never another tenant's row. A vendor / Super Admin caller supplies
 * client_id on create because their token carries no client claim (the vendor →
 * client link is not in the schema yet; documented limitation).
 *
 * STATUS / PRIORITY: the ONLY approved values are the TASK_STATUSES /
 * TASK_PRIORITIES sets above. Anything else is rejected (400) — no invented
 * states, mirroring the migration's CHECK constraints.
 */
@Injectable()
export class TasksService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Resolve the caller's own live school id (empty-not-leak if none). */
  private async resolveClient(user: AuthedUser): Promise<string | null> {
    if (!user?.client) return null;
    const r = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
      [user.client],
    );
    return r.rows[0]?.id ?? null;
  }

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /** A vendor caller is detected by the `vendor` claim (owner_vendor_id). */
  private isVendor(user: AuthedUser): boolean {
    return !!user?.vendor;
  }

  /** C51: only a vendor or a Super Admin may ever see internal `notes`. */
  private maySeeNotes(user: AuthedUser): boolean {
    return this.isVendor(user) || this.isSuperAdmin(user);
  }

  /**
   * Build the C51 read scope for a caller. Returns the WHERE fragment, its
   * params, and whether the caller may see `notes`. A school caller with no
   * live client → NO_CLIENT_SCOPE (empty-not-leak). The fragment always keeps
   * `t.deleted_at IS NULL` (soft-deleted tasks are never surfaced).
   */
  private async resolveReadScope(
    user: AuthedUser,
  ): Promise<{ where: string; params: unknown[]; maySeeNotes: boolean }> {
    if (this.isSuperAdmin(user)) {
      return { where: 't.deleted_at IS NULL', params: [], maySeeNotes: true };
    }
    if (this.isVendor(user)) {
      // C51: vendor sees the internal tasks assigned to their vendor org.
      return {
        where: 't.deleted_at IS NULL AND t.assigned_to_vendor_id = $1',
        params: [user.vendor],
        maySeeNotes: true,
      };
    }
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    // C51: a school scope sees ONLY client_visible milestones / pending actions.
    return {
      where: 't.deleted_at IS NULL AND t.client_id = $1 AND t.client_visible = TRUE',
      params: [clientId],
      maySeeNotes: false,
    };
  }

  /**
   * POST /tasks — create a task / milestone (PRS §14.12). created_by is the
   * caller. A school caller is tenant-locked to their OWN client (a body
   * client_id for another tenant → 404); a vendor / Super Admin caller supplies
   * client_id (validated to exist). Statuses/priorities are validated against
   * the approved sets only.
   */
  async create(user: AuthedUser, dto: CreateTaskDto) {
    const status: TaskStatus = dto.status ?? 'todo';
    if (!(TASK_STATUSES as readonly string[]).includes(status)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `status must be one of ${TASK_STATUSES.join(', ')}` });
    }
    const priority: TaskPriority = dto.priority ?? 'Medium';
    if (!(TASK_PRIORITIES as readonly string[]).includes(priority)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `priority must be one of ${TASK_PRIORITIES.join(', ')}` });
    }

    let clientId: string;
    if (this.isSuperAdmin(user) || this.isVendor(user)) {
      // Vendor/platform: the token carries no client claim → client_id from body.
      if (!dto.client_id) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'client_id is required for this scope' });
      }
      clientId = dto.client_id;
      if (this.isSuperAdmin(user)) {
        // Platform scope: any existing client.
        const c = await this.pool.query(
          `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
          [clientId],
        );
        if (!c.rows[0]) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
      } else {
        // Vendor scope: the client MUST belong to the caller's vendor (owner or
        // servicing) — fixes M9 IDOR (vendor-supplied client_id was only
        // existence-checked, never matched against user.vendor → cross-tenant write).
        const c = await this.pool.query(
          `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
          [clientId, user.vendor],
        );
        if (!c.rows[0]) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
      }
    } else {
      // School caller: tenant isolation — client_id is the caller's OWN client.
      const own = await this.resolveClient(user);
      if (!own) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
      if (dto.client_id && dto.client_id !== own) {
        throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
      }
      clientId = own;
    }

    const r = await this.pool.query(
      `INSERT INTO tasks
         (client_id, project_id, order_id, title, detail, status, priority, deadline,
          client_visible, notes, assigned_to_vendor_id, assigned_to_user_id, created_by, is_blocker)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        clientId,
        dto.project_id ?? null,
        dto.order_id ?? null,
        dto.title,
        dto.detail ?? null,
        status,
        priority,
        dto.deadline ?? null,
        dto.client_visible ?? false,
        dto.notes ?? null,
        dto.assigned_to_vendor_id ?? null,
        dto.assigned_to_user_id ?? null,
        user.sub,
        dto.is_blocker ?? false,
      ],
    );
    return { data: this.project(r.rows[0], this.maySeeNotes(user)) };
  }

  /**
   * GET /tasks — C51-filtered list. School scope → client_visible only (notes
   * stripped); vendor scope → tasks assigned to their vendor org; Super Admin →
   * everything. `overdue` is derived for the caller's convenience (§5.7).
   */
  async list(user: AuthedUser) {
    const scope = await this.resolveReadScope(user);
    const r = await this.pool.query(
      `SELECT t.*,
              (t.deadline IS NOT NULL AND t.deadline < now() AND t.status <> 'done') AS overdue
         FROM tasks t
        WHERE ${scope.where}
        ORDER BY t.created_at DESC`,
      scope.params,
    );
    return { data: r.rows.map((row) => this.project(row, scope.maySeeNotes)) };
  }

  /**
   * GET /tasks/overdue — deadline < now() AND status <> 'done', in the caller's
   * visible scope (C51). `is_blocker` is surfaced so §5.7 blockers can be
   * actioned. Ordered by soonest deadline.
   */
  async overdue(user: AuthedUser) {
    const scope = await this.resolveReadScope(user);
    const r = await this.pool.query(
      `SELECT t.*, TRUE AS overdue
         FROM tasks t
        WHERE ${scope.where} AND t.deadline < now() AND t.status <> 'done'
        ORDER BY t.deadline ASC`,
      scope.params,
    );
    return { data: r.rows.map((row) => this.project(row, scope.maySeeNotes)) };
  }

  /**
   * GET /tasks/:id — scoped detail. The task is fetched within the caller's C51
   * read scope, so a foreign-tenant id OR a task the scope may not see (e.g. a
   * non-visible internal task for a school caller) resolves to nothing → 404
   * (never another tenant's row, empty-not-leak).
   */
  async detail(user: AuthedUser, id: string) {
    this.assertUuidId(id);
    const scope = await this.resolveReadScope(user);
    const r = await this.pool.query(
      `SELECT t.* FROM tasks t WHERE t.id = $1 AND ${scope.where}`,
      [id, ...scope.params],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'TASK_NOT_FOUND' });
    return { data: this.project(row, scope.maySeeNotes) };
  }

  /**
   * PATCH /tasks/:id — update status / deadline / assigned_to_* / notes /
   * client_visible and friends. Authorization is enforced server-side (C51): a
   * Super Admin, the
   * task's creator, or the vendor the task is assigned to may update it; a
   * school caller is additionally tenant-locked to their OWN client (a foreign
   * client's task → 404). Statuses/priorities are validated against the approved
   * sets only.
   */
  async update(user: AuthedUser, id: string, dto: UpdateTaskDto) {
    this.assertUuidId(id);
    if (dto.status !== undefined && !(TASK_STATUSES as readonly string[]).includes(dto.status)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `status must be one of ${TASK_STATUSES.join(', ')}` });
    }
    if (dto.priority !== undefined && !(TASK_PRIORITIES as readonly string[]).includes(dto.priority)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `priority must be one of ${TASK_PRIORITIES.join(', ')}` });
    }

    const cur = await this.pool.query(
      `SELECT id, client_id, assigned_to_vendor_id, created_by
         FROM tasks WHERE id = $1 AND deleted_at IS NULL`,
      [id],
    );
    const row = cur.rows[0];
    if (!row) throw new NotFoundException({ code: 'TASK_NOT_FOUND' });

    // Tenant isolation: a school caller may only touch their OWN client's tasks.
    const ownClient = await this.resolveClient(user);
    if (ownClient && row.client_id !== ownClient) {
      throw new NotFoundException({ code: 'TASK_NOT_FOUND' });
    }

    // C51 authorization: Super Admin, the creator, or the assigned vendor.
    const isCreator = row.created_by === user.sub;
    const isAssignedVendor = this.isVendor(user) && row.assigned_to_vendor_id === user.vendor;
    if (!this.isSuperAdmin(user) && !isCreator && !isAssignedVendor) {
      throw new ForbiddenException({
        code: 'TASK_UPDATE_NOT_PERMITTED',
        message: 'Only the assigned vendor, the task creator, or a Super Admin may update this task (C51)',
      });
    }

    const sets: string[] = [];
    const params: unknown[] = [];
    const assign = (col: string, val: unknown) => {
      params.push(val);
      sets.push(`${col} = $${params.length}`);
    };
    if (dto.title !== undefined) assign('title', dto.title);
    if (dto.detail !== undefined) assign('detail', dto.detail);
    if (dto.status !== undefined) assign('status', dto.status);
    if (dto.priority !== undefined) assign('priority', dto.priority);
    if (dto.deadline !== undefined) assign('deadline', dto.deadline);
    if (dto.client_visible !== undefined) assign('client_visible', dto.client_visible);
    if (dto.notes !== undefined) assign('notes', dto.notes);
    if (dto.assigned_to_vendor_id !== undefined) assign('assigned_to_vendor_id', dto.assigned_to_vendor_id);
    if (dto.assigned_to_user_id !== undefined) assign('assigned_to_user_id', dto.assigned_to_user_id);
    if (dto.is_blocker !== undefined) assign('is_blocker', dto.is_blocker);
    if (sets.length === 0) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'no updatable fields supplied' });
    }

    sets.push('updated_at = now()');
    params.push(id);
    const upd = await this.pool.query(
      `UPDATE tasks SET ${sets.join(', ')} WHERE id = $${params.length} AND deleted_at IS NULL RETURNING *`,
      params,
    );
    return { data: this.project(upd.rows[0], this.maySeeNotes(user)) };
  }

  /** Task projection (snake_case, matching the rest of the API). C51: `notes`
   *  is ONLY surfaced when the caller may see internal notes; otherwise null. */
  private project(row: any, maySeeNotes: boolean) {
    return {
      id: row.id,
      client_id: row.client_id,
      project_id: row.project_id ?? null,
      order_id: row.order_id ?? null,
      title: row.title,
      detail: row.detail ?? null,
      status: row.status,
      priority: row.priority,
      deadline: row.deadline ?? null,
      client_visible: row.client_visible,
      // C51: notes are INTERNAL — never returned to a client scope.
      notes: maySeeNotes ? (row.notes ?? null) : null,
      assigned_to_vendor_id: row.assigned_to_vendor_id ?? null,
      assigned_to_user_id: row.assigned_to_user_id ?? null,
      created_by: row.created_by ?? null,
      is_blocker: row.is_blocker,
      overdue: row.overdue ?? false,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  /**
   * UUID-format guard (empty-not-leak convention — run-92). A garbage /
   * non-UUID `:id` must 404 BEFORE it reaches `WHERE id = $N`; a raw id raises
   * pg `22P02 invalid input syntax for type uuid` → HTTP 500 (reproduced on the
   * dev cluster). Mirrors reprint.service `assertUuidId` and the complaints
   * `detail`/`loadOwn` guards (3c63a7f / run-91). Tenant scoping + scope are
   * untouched — this only rejects malformed ids, never widens what a caller sees.
   */
  private assertUuidId(id: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code: 'TASK_NOT_FOUND' });
    }
  }
}
