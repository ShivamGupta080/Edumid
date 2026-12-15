import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/** C44 priorities — the approved set, never extended here. */
const COMPLAINT_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;

/**
 * C37 lifecycle. The existing school code constrains `status` to exactly
 * open → resolved → closed; we keep that same set so the school projection
 * stays compatible. `confirmed` is an audit EVENT, not a status (closing needs
 * complainant/school confirmation first — C37).
 */
const COMPLAINT_STATUSES = ['open', 'resolved', 'closed'] as const;

/**
 * C37 audit actions (also drives the C56 reopen history and C44 escalation
 * history). Mirrored by the `complaint_events.action` CHECK in migration 0016.
 */
const COMPLAINT_ACTIONS = [
  'created', 'assigned', 'progress', 'resolved',
  'confirmed', 'closed', 'reopened', 'sla_paused', 'escalated',
] as const;

/** C56: default reopen window is 7 calendar days after resolution. */
const REOPEN_WINDOW_DAYS = 7;

/**
 * TASK-1 complaint-handling role gate (owner permission spec, 2026-12-14).
 * Complaint HANDLING (assign / progress / resolve / confirm-close / reopen) is
 * a Principal / Super Principal / Owner / Vice Principal / Coordinator power.
 * A Student / Parent / Staff / Teacher caller is 403 (previously only
 * @RequireScope('client') + tenant isolation gated these — any client-scoped
 * role could handle a complaint). `super_admin` bypasses via isSuperAdmin().
 */
const COMPLAINT_MANAGE_ROLES = ['school_admin', 'super_principal', 'admin', 'vice_principal', 'school_coordinator'] as const;

/**
 * Complaints + SLA (C37 lifecycle, C44 SLA, C56 reopen).
 *
 * Every method is tenant-scoped to the caller's OWN school via resolveClient()
 * (the `client` claim on the verified token) — never a body/query-supplied
 * client_id (C59/C-1, empty-not-leak). A foreign complaint id → 404, never
 * another tenant's row.
 *
 * Documented follow-up (NOT built in this slice): C44 automatic reminder +
 * escalation BULLMQ jobs (reminders before deadlines, auto-escalation to the
 * responsible Vendor Manager / Super Admin when overdue) need the queue
 * infrastructure — see modules/queue. This slice exposes the SLA data
 * (response_by / resolution_by / responded_at / resolved_at + escalation
 * events) that those jobs will consume.
 */
@Injectable()
export class ComplaintsService {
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

  /**
   * TASK-1 complaint-handling gate (owner permission spec, 2026-12-14): only a
   * school management / coordinator role may assign, progress, resolve,
   * confirm-close or reopen a complaint. Student/Parent/Staff/Teacher → 403
   * (they may RAISE and VIEW their own, never handle others').
   */
  private assertComplaintManager(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (!user || !(COMPLAINT_MANAGE_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only the Principal, Super Principal, Owner, Vice Principal or Coordinator may handle complaints (TASK-1)',
      });
    }
  }

  /** An authorised school representative = the school management / coordinator roles. */
  private isSchoolRep(user: AuthedUser): boolean {
    return !!user && (COMPLAINT_MANAGE_ROLES as readonly string[]).includes(user.role);
  }

  /**
   * D-79: the non-manager READ filter (`raised_by = caller`). Returns null for a
   * school-management role / Super Admin — null means "no filter", i.e. the whole
   * school ledger. A missing or malformed caller id is rejected 403 rather than
   * degraded to the NULL sentinel (which would fail OPEN) or handed to pg as a
   * non-UUID (`22P02` → 500, the malformed-id guard class).
   */
  private ownRowFilter(user: AuthedUser): string | null {
    if (user?.role === 'super_admin' || this.isSchoolRep(user)) return null;
    const sub = user?.sub;
    if (!sub || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sub)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'A complaint read requires a school-management role or the raiser (C44)',
      });
    }
    return sub;
  }

  /**
   * C37 confirm-resolution gate (owner permission spec, 2026-12-14, item 1):
   * the complainant (the person who RAISED the complaint — ANY role), an
   * authorised school representative, or Super Admin may confirm resolution.
   * A different student/parent/staff/teacher (not the raiser) is 403 —
   * nobody acts for someone else except the authorised school rep.
   */
  private assertCanConfirmClose(user: AuthedUser, row: any): void {
    if (user?.role === 'super_admin') return;
    if (this.isSchoolRep(user)) return;
    if (user && row?.raised_by === user.sub) return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: 'Only the complainant, an authorised school representative or Super Admin may confirm the resolution (C37)',
    });
  }

  /**
   * C56 reopen gate (owner permission spec, 2026-12-14, item 1): within 7 days
   * of resolution the complainant (ANY role) or an authorised school
   * representative may reopen. After 7 days ONLY Super Admin may reopen.
   */
  private assertCanReopen(user: AuthedUser, row: any): void {
    if (user?.role === 'super_admin') return;
    const withinWindow =
      !!row?.resolved_at &&
      (Date.now() - new Date(row.resolved_at).getTime()) / 86_400_000 <= REOPEN_WINDOW_DAYS;
    if (!withinWindow) {
      throw new ForbiddenException({
        code: 'REOPEN_WINDOW_EXPIRED',
        message: `Reopen window of ${REOPEN_WINDOW_DAYS} days has passed — Super Admin approval required (C56)`,
      });
    }
    if (!this.isSchoolRep(user) && user?.sub !== row?.raised_by) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only the complainant or an authorised school representative may reopen within the window (C56)',
      });
    }
  }

  /** Append-only audit row (C37). Never updated or deleted → C56 history intact. */
  private async recordEvent(
    complaintId: string,
    actorId: string | null,
    action: typeof COMPLAINT_ACTIONS[number],
    fromStatus: string | null,
    toStatus: string | null,
    note: string | null,
  ) {
    await this.pool.query(
      `INSERT INTO complaint_events (complaint_id, actor_id, action, from_status, to_status, note)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [complaintId, actorId, action, fromStatus, toStatus, note],
    );
  }

  /**
   * C44 — compute the SLA clocks from the chosen category's configurable
   * response/resolution deadlines. Priority is recorded on the complaint (C44
   * priority set) but does NOT itself change the deadline: the category is the
   * approved source of the deadlines. (Assumption noted for reviewers.)
   */
  private async slaWindows(categoryId: string | null | undefined) {
    if (!categoryId) {
      return { responseHours: 24, resolutionHours: 168, category_id: null as string | null };
    }
    const r = await this.pool.query(
      `SELECT id, response_deadline_hours, resolution_deadline_hours
         FROM complaint_categories
        WHERE id = $1 AND active = TRUE`,
      [categoryId],
    );
    const cat = r.rows[0];
    if (!cat) throw new BadRequestException({ code: 'CATEGORY_NOT_FOUND', message: 'Unknown or inactive complaint category' });
    return {
      responseHours: cat.response_deadline_hours,
      resolutionHours: cat.resolution_deadline_hours,
      category_id: cat.id as string,
    };
  }

  /**
   * POST /complaints — raise a complaint (C37). status='open', raised_by = the
   * caller, response_by/resolution_by derived from the category deadlines (C44).
   * Records a 'created' audit event.
   */
  async raise(user: AuthedUser, dto: CreateComplaintDto) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!dto.subject || !dto.subject.trim()) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'subject is required' });
    }
    if (dto.priority && !(COMPLAINT_PRIORITIES as readonly string[]).includes(dto.priority)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `priority must be one of ${COMPLAINT_PRIORITIES.join(', ')}` });
    }

    const sla = await this.slaWindows(dto.categoryId);
    const priority = dto.priority ?? 'Medium';

    const r = await this.pool.query(
      `INSERT INTO complaints (client_id, subject, detail, status, raised_by, category_id, priority,
                               response_by, resolution_by)
       VALUES ($1,$2,$3,'open',$4,$5,$6,
               now() + ($7 || ' hours')::interval,
               now() + ($8 || ' hours')::interval)
       RETURNING id, subject, detail, status, created_at, priority, category_id,
                 response_by, resolution_by`,
      [clientId, dto.subject.trim(), dto.detail ?? null, user.sub, sla.category_id, priority,
       String(sla.responseHours), String(sla.resolutionHours)],
    );
    const c = r.rows[0];
    await this.recordEvent(c.id, user.sub, 'created', null, 'open', dto.detail ?? null);
    return { data: this.project(c) };
  }

  /**
   * GET /complaints — the caller's OWN school complaints, newest first, with
   * category, priority, SLA fields and an `overdue` boolean (C44: past the
   * resolution deadline and not yet resolved/closed).
   *
   * D-79 (security): a school-management role (or Super Admin) sees the whole
   * school ledger; EVERY other role — student, parent, teacher, staff, driver —
   * sees ONLY the complaints it raised. `detail()` already enforced that rule
   * through `loadOwn`; this list did not, so any client-scoped token could read
   * every complaint's `detail` body. A NULL sentinel ($2) expresses "no filter"
   * so the school-wide path needs no dynamic WHERE.
   */
  async list(user: AuthedUser) {
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const ownRaisedBy = this.ownRowFilter(user);
    const r = await this.pool.query(
      `SELECT c.id, c.subject, c.detail, c.status, c.priority, c.created_at,
              c.category_id, cc.name AS category_name,
              c.response_by, c.resolution_by, c.responded_at, c.resolved_at, c.closed_at,
              c.reopen_count,
              (c.resolution_by IS NOT NULL
                 AND c.resolution_by < now()
                 AND c.status NOT IN ('resolved','closed')) AS overdue
         FROM complaints c
         LEFT JOIN complaint_categories cc ON cc.id = c.category_id
        WHERE c.client_id = $1 AND c.deleted_at IS NULL
          AND ($2::uuid IS NULL OR c.raised_by = $2)
        ORDER BY c.created_at DESC`,
      [clientId, ownRaisedBy],
    );
    return { data: r.rows.map((c) => this.project(c)) };
  }

  /**
   * GET /complaints/:id — detail + the complaint_events history (C37 audit,
   * C56 reopen history). Tenant-scoped: a foreign id → 404.
   *
   * D-79 (security): tenant scope alone was NOT enough — any client-scoped role
   * could read any complaint of its own school, including another raiser's
   * `detail` and the full event history (manager notes). Same own-row rule as
   * list(): a manager reads any complaint of the school, everyone else only the
   * complaint it raised (404 otherwise — empty-not-leak, no id oracle).
   */
  async detail(user: AuthedUser, complaintId: string) {
    // UUID-format guard (empty-not-leak convention, same as loadOwn below):
    // a garbage / non-UUID id must 404 BEFORE it reaches `WHERE c.id = $1`,
    // otherwise pg raises 22P02 `invalid input syntax for type uuid` -> 500.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(complaintId)) {
      throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
    }
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const ownRaisedBy = this.ownRowFilter(user);

    const r = await this.pool.query(
      `SELECT c.id, c.subject, c.detail, c.status, c.priority, c.created_at,
              c.category_id, cc.name AS category_name,
              c.raised_by, c.assigned_to_vendor_id, c.assigned_to_user_id, c.assigned_at,
              c.response_by, c.resolution_by, c.responded_at, c.resolved_at, c.closed_at,
              c.reopened_at, c.reopen_count, c.reopened_by, c.reopen_reason,
              c.sla_paused_at, c.sla_pause_reason,
              (c.resolution_by IS NOT NULL
                 AND c.resolution_by < now()
                 AND c.status NOT IN ('resolved','closed')) AS overdue
         FROM complaints c
         LEFT JOIN complaint_categories cc ON cc.id = c.category_id
        WHERE c.id = $1 AND c.client_id = $2 AND c.deleted_at IS NULL
          AND ($3::uuid IS NULL OR c.raised_by = $3)`,
      [complaintId, clientId, ownRaisedBy],
    );
    const c = r.rows[0];
    if (!c) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });

    const events = await this.pool.query(
      `SELECT id, actor_id, action, from_status, to_status, note, created_at
         FROM complaint_events
        WHERE complaint_id = $1
        ORDER BY created_at ASC, id ASC`,
      [complaintId],
    );
    return {
      data: { ...this.project(c), history: events.rows.map((e) => this.projectEvent(e)) },
    };
  }

  /** Load the caller's OWN complaint or 404 (shared by all mutations). */
  private async loadOwn(user: AuthedUser, complaintId: string) {
    // UUID-format guard (empty-not-leak convention): a garbage / non-UUID id
    // must 404, never hit pg and 500 with `invalid input syntax for type uuid`.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(complaintId)) {
      throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
    }
    // Super Admin is platform-scoped (may not carry a `client` claim), so it
    // loads by id alone — the C56 "after 7 days only Super Admin" authority
    // must work across schools. Every other role stays client-scoped.
    if (user?.role === 'super_admin') {
      const sa = await this.pool.query(
        `SELECT * FROM complaints WHERE id = $1 AND deleted_at IS NULL`,
        [complaintId],
      );
      const srow = sa.rows[0];
      if (!srow) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
      return srow;
    }
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT * FROM complaints WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [complaintId, clientId],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'COMPLAINT_NOT_FOUND' });
    return row;
  }

  /**
   * PATCH /complaints/:id/assign — assign to a responsible Vendor / Sub Vendor
   * or an operational staff user (C37). Records an 'assigned' event.
   */
  async assign(user: AuthedUser, complaintId: string, dto: AssignComplaintDto) {
    this.assertComplaintManager(user);
    const row = await this.loadOwn(user, complaintId);
    if (!dto.vendorId && !dto.userId) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'vendorId or userId is required' });
    }
    const r = await this.pool.query(
      `UPDATE complaints
          SET assigned_to_vendor_id = COALESCE($1, assigned_to_vendor_id),
              assigned_to_user_id   = COALESCE($2, assigned_to_user_id),
              assigned_at           = now(),
              updated_at            = now()
        WHERE id = $3 AND client_id = $4 AND deleted_at IS NULL
        RETURNING id, subject, detail, status, created_at, priority, category_id,
                  response_by, resolution_by, assigned_to_vendor_id, assigned_to_user_id, assigned_at`,
      [dto.vendorId ?? null, dto.userId ?? null, complaintId, row.client_id],
    );
    await this.recordEvent(complaintId, user.sub, 'assigned', row.status, row.status,
      dto.note ?? `assigned to vendor=${dto.vendorId ?? '-'} user=${dto.userId ?? '-'}`);
    return { data: this.project(r.rows[0]) };
  }

  /**
   * POST /complaints/:id/progress — append a progress note. No status change
   * (C37: assigned staff update progress). Records a 'progress' event.
   */
  async progress(user: AuthedUser, complaintId: string, dto: ProgressComplaintDto) {
    this.assertComplaintManager(user);
    const row = await this.loadOwn(user, complaintId);
    if (!dto.note || !dto.note.trim()) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'note is required' });
    }
    await this.recordEvent(complaintId, user.sub, 'progress', row.status, row.status, dto.note.trim());
    await this.pool.query(`UPDATE complaints SET updated_at = now() WHERE id = $1`, [complaintId]);
    return { data: { id: complaintId, status: row.status, note: dto.note.trim() } };
  }

  /**
   * POST /complaints/:id/resolve — assigned staff submit a resolution (C37).
   * Sets status='resolved', resolved_at=now(). Does NOT auto-close: closing
   * needs the complainant / authorised school representative to confirm first
   * (C37). Records a 'resolved' event.
   */
  async resolve(user: AuthedUser, complaintId: string, dto: ResolveComplaintDto) {
    this.assertComplaintManager(user);
    const row = await this.loadOwn(user, complaintId);
    if (row.status === 'closed') {
      throw new BadRequestException({ code: 'ALREADY_CLOSED', message: 'A closed complaint cannot be resolved' });
    }
    const r = await this.pool.query(
      `UPDATE complaints
          SET status = 'resolved', resolved_at = now(), updated_at = now()
        WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL
        RETURNING id, subject, detail, status, created_at, priority, category_id,
                  response_by, resolution_by, responded_at, resolved_at`,
      [complaintId, row.client_id],
    );
    await this.recordEvent(complaintId, user.sub, 'resolved', row.status, 'resolved', dto?.note ?? null);
    return { data: this.project(r.rows[0]) };
  }

  /**
   * POST /complaints/:id/confirm-close — the complainant / authorised school
   * representative confirms the resolution, then the complaint is closed (C37).
   * Records a 'confirmed' event followed by a 'closed' event. Only a resolved
   * complaint can be confirmed-closed.
   */
  async confirmClose(user: AuthedUser, complaintId: string, dto: ConfirmCloseDto) {
    const row = await this.loadOwn(user, complaintId);
    this.assertCanConfirmClose(user, row);
    if (row.status !== 'resolved') {
      throw new BadRequestException({
        code: 'NOT_RESOLVED',
        message: 'Resolution must be confirmed before closing (C37) — complaint is not resolved',
      });
    }
    await this.recordEvent(complaintId, user.sub, 'confirmed', 'resolved', 'resolved', dto?.note ?? null);
    const r = await this.pool.query(
      `UPDATE complaints
          SET status = 'closed', closed_at = now(), updated_at = now()
        WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL
        RETURNING id, subject, detail, status, created_at, priority, category_id,
                  response_by, resolution_by, resolved_at, closed_at`,
      [complaintId, row.client_id],
    );
    await this.recordEvent(complaintId, user.sub, 'closed', 'resolved', 'closed', dto?.note ?? null);
    return { data: this.project(r.rows[0]) };
  }

  /**
   * POST /complaints/:id/reopen — C56. Allowed only within 7 calendar days of
   * resolved_at by the complainant / authorised school representative. After
   * the 7-day window, ONLY a Super Admin may reopen.
   *
   * RESOLVED ASSUMPTION (documented): the token exposes a single `role` claim
   * (AuthedUser.role), so "Super Admin" is detected as role === 'super_admin'
   * (the platform key used throughout the RBAC migration 0012). If EdumID later
   * issues multi-role tokens, this check must consult the full role set.
   *
   * History + SLA records stay intact (C56): we never delete complaint_events
   * and never reset the SLA timestamps — we only reset status to 'open',
   * increment reopen_count and stamp reopened_at / reopened_by / reopen_reason.
   */
  async reopen(user: AuthedUser, complaintId: string, dto: ReopenComplaintDto) {
    const row = await this.loadOwn(user, complaintId);
    this.assertCanReopen(user, row);
    if (!dto.reason || !dto.reason.trim()) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'reason is required to reopen (C56)' });
    }
    if (row.status !== 'resolved') {
      throw new BadRequestException({ code: 'NOT_REOPENABLE', message: 'Only a resolved complaint can be reopened (C56)' });
    }

    const r = await this.pool.query(
      `UPDATE complaints
          SET status = 'open',
              reopen_count = reopen_count + 1,
              reopened_at  = now(),
              reopened_by  = $1,
              reopen_reason = $2,
              resolved_at  = NULL,
              closed_at    = NULL,
              updated_at   = now()
        WHERE id = $3 AND client_id = $4 AND deleted_at IS NULL
        RETURNING id, subject, detail, status, created_at, priority, category_id,
                  response_by, resolution_by, reopen_count, reopened_at`,
      [user.sub, dto.reason.trim(), complaintId, row.client_id],
    );
    await this.recordEvent(complaintId, user.sub, 'reopened', 'resolved', 'open', dto.reason.trim());
    return { data: this.project(r.rows[0]) };
  }

  /**
   * GET /complaints/sla/report — C44 SLA report for the caller's OWN school:
   * response time, resolution time, overdue status and escalation history per
   * complaint. Escalation history is read from the append-only 'escalated'
   * complaint_events (C44). Response/resolution time are measured from raise
   * (created_at) to responded_at / resolved_at.
   *
   * NOTE (documented follow-up): the C44 reminder + automatic-escalation jobs
   * (BULLMQ) are not built in this slice — this report surfaces the data they
   * will act on.
   */
  async slaReport(user: AuthedUser) {
    // D-79 (security): a school-wide SLA aggregate + the escalation notes that
    // managers write into complaint_events is a MANAGEMENT read. It has no
    // non-manager consumer (mobile/web only use POST /complaints), so the route
    // is gated on the TASK-1 management set (+ Super Admin) — a student, parent,
    // teacher, staff or driver caller is 403 NOT_AUTHORISED.
    if (!(user?.role === 'super_admin' || this.isSchoolRep(user))) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only a school management role may read the school-wide SLA report (C44)',
      });
    }
    const clientId = await this.resolveClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    const r = await this.pool.query(
      `SELECT c.id, c.subject, c.status, c.priority, c.created_at,
              c.response_by, c.resolution_by, c.responded_at, c.resolved_at, c.closed_at,
              c.reopen_count,
              (c.resolution_by IS NOT NULL
                 AND c.resolution_by < now()
                 AND c.status NOT IN ('resolved','closed')) AS overdue,
              EXTRACT(EPOCH FROM (c.responded_at - c.created_at)) / 3600.0 AS response_hours,
              EXTRACT(EPOCH FROM (c.resolved_at - c.created_at)) / 3600.0 AS resolution_hours
         FROM complaints c
        WHERE c.client_id = $1 AND c.deleted_at IS NULL
        ORDER BY c.created_at DESC`,
      [clientId],
    );

    // Escalation history per complaint (C44). Kept as a second pass so the main
    // aggregate stays a single simple query.
    const esc = await this.pool.query(
      `SELECT e.complaint_id, e.actor_id, e.note, e.created_at
         FROM complaint_events e
         JOIN complaints c ON c.id = e.complaint_id
        WHERE c.client_id = $1 AND e.action = 'escalated'
        ORDER BY e.created_at ASC`,
      [clientId],
    );
    const escalationsByComplaint = new Map<string, any[]>();
    for (const e of esc.rows) {
      const list = escalationsByComplaint.get(e.complaint_id) ?? [];
      list.push({ actorId: e.actor_id, note: e.note, at: e.created_at });
      escalationsByComplaint.set(e.complaint_id, list);
    }

    return {
      data: r.rows.map((c) => ({
        id: c.id,
        subject: c.subject,
        status: c.status,
        priority: c.priority,
        createdAt: c.created_at,
        responseBy: c.response_by,
        resolutionBy: c.resolution_by,
        respondedAt: c.responded_at,
        resolvedAt: c.resolved_at,
        closedAt: c.closed_at,
        overdue: c.overdue,
        responseHours: c.response_hours === null ? null : Number(c.response_hours),
        resolutionHours: c.resolution_hours === null ? null : Number(c.resolution_hours),
        reopenCount: c.reopen_count,
        escalationHistory: escalationsByComplaint.get(c.id) ?? [],
      })),
    };
  }

  /** Shared camelCase projection — same shape as school-data where sensible. */
  private project(c: any) {
    return {
      id: c.id,
      subject: c.subject,
      detail: c.detail,
      status: c.status,
      priority: c.priority,
      categoryId: c.category_id,
      categoryName: c.category_name ?? null,
      responseBy: c.response_by,
      resolutionBy: c.resolution_by,
      respondedAt: c.responded_at,
      resolvedAt: c.resolved_at,
      closedAt: c.closed_at,
      overdue: Boolean(c.overdue),
      reopenCount: c.reopen_count,
      reopenedAt: c.reopened_at,
      createdAt: c.created_at,
    };
  }

  private projectEvent(e: any) {
    return {
      id: e.id,
      actorId: e.actor_id,
      action: e.action,
      fromStatus: e.from_status,
      toStatus: e.to_status,
      note: e.note,
      at: e.created_at,
    };
  }
}

/* ─── DTOs (class-validator; exported from the service file per repo pattern) ── */

export class CreateComplaintDto {
  @IsString() @IsNotEmpty() @MaxLength(200)
  subject?: string;

  @IsOptional() @IsString()
  detail?: string;

  @IsOptional() @IsUUID()
  categoryId?: string;

  @IsOptional() @IsIn(COMPLAINT_PRIORITIES as unknown as string[])
  priority?: 'Critical' | 'High' | 'Medium' | 'Low';
}

export class AssignComplaintDto {
  @IsOptional() @IsUUID()
  vendorId?: string;

  @IsOptional() @IsUUID()
  userId?: string;

  @IsOptional() @IsString()
  note?: string;
}

export class ProgressComplaintDto {
  @IsString() @IsNotEmpty()
  note?: string;
}

export class ResolveComplaintDto {
  @IsOptional() @IsString()
  note?: string;
}

export class ConfirmCloseDto {
  @IsOptional() @IsString()
  note?: string;
}

export class ReopenComplaintDto {
  @IsString() @IsNotEmpty()
  reason?: string;
}
