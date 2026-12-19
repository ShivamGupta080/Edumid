import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import {
  assertUuidId,
  resolveReadCampuses,
  resolveWriteCampus,
} from '../../common/campus-scope.util';
import {
  CATALOG_DATA,
  CatalogData,
  CatalogItem,
  isPurchasable,
  publicRate,
} from '../public/catalog';
import { nextOrderNoValue } from '../orders/order_no.util';
import { FormSettingsService } from '../forms/form-settings.service';
import { entityFromSlug, EntityKey } from '../forms/form-settings.constants';
import {
  ActivityQueryDto,
  AttendanceAlertsDto,
  CreateClientOrderDto,
  CreateClientRequestDto,
  FormSettingsDto,
  RequestItemDto,
  RequestsQueryDto,
} from './principal.dto';

/**
 * Principal app BW1 — the school/principal-scope endpoints the prototype needs
 * and the backend did not have (matrix §9 rows 10 attalerts · 19 formset ·
 * 28 social · 30 activity · 34 requests · 35 newrequest · 39 checkout).
 *
 * Contract rules implemented here (all server-side, never from the body):
 *  • Role gate first: only a school authority (`school_admin` = Principal,
 *    `super_principal`, `admin`, `super_admin`) reaches this surface. A
 *    teacher/staff/parent/student/vendor token → 403 NOT_AUTHORISED before any
 *    query (deny-before-touch, so the refusal never leaks a campus answer).
 *  • Campus scope: READS use the campus SET from the verified token
 *    (`resolveReadCampuses`: Owner/admin = all campuses, Super Principal = its
 *    own `user_campuses`, every other role = its token campus; empty set reads
 *    nothing). WRITES use `resolveWriteCampus`, which 403s a campus outside the
 *    caller's set. A row-targeted write (PUT /school/forms/:id) resolves 404
 *    when the row is not in the caller's campus set — isolation by "not found".
 *  • Money: the server computes every total from the shared catalogue. No
 *    client-supplied total/amount field exists on any DTO, so a body cannot
 *    state its own price (ValidationPipe forbids unknown properties anyway).
 *  • No fabricated data: an absent source answers an explicit honest-empty
 *    (recognition, alert send log) instead of a sample.
 */

/** Roles allowed on the Principal surface (mirrors the commerce caller matrix). */
const PRINCIPAL_ROLES = new Set(['school_admin', 'super_principal', 'admin', 'super_admin']);

/**
 * Documented DEFAULTS for the attendance-alert document — the prototype's own
 * initial state (`state.attAlert`, `principal_app_prototype.html:2790`). Returned
 * with `configured:false` until the school saves its own row, so the app can
 * render the toggles without ever claiming a saved setting exists.
 * Times are normalised to 24-hour `HH:MM` (the prototype shows "5:00 PM").
 */
export const ATTENDANCE_ALERT_DEFAULTS = {
  master: true,
  on: { Present: false, Absent: true, Leave: true },
  callClip: true,
  dailySummary: true,
  summaryTime: '16:30',
  sms: true,
  smsDaily: true,
  smsTime: '17:00',
  quiet: false,
  quietFrom: '21:00',
  quietTo: '07:00',
  smsIncludeLink: true,
  appName: null as string | null,
  appLink: null as string | null,
};

const ALERT_BOOL_KEYS = [
  'master', 'callClip', 'dailySummary', 'sms', 'smsDaily', 'quiet', 'smsIncludeLink',
] as const;
const ALERT_TIME_KEYS = ['summaryTime', 'smsTime', 'quietFrom', 'quietTo'] as const;
const ALERT_STR_KEYS = ['appName', 'appLink'] as const;
const ALERT_STATUS_KEYS = ['Present', 'Absent', 'Leave'] as const;

/** Field types the Form Settings custom-field builder offers (prototype dialog). */
const CUSTOM_FIELD_TYPES = new Set([
  'Text', 'Number', 'Email', 'Phone', 'Date', 'Dropdown', 'Checkbox',
  'Radio', 'Multi-select', 'Text area', 'Image',
]);

const ROLE_TABS = new Set(['student', 'teacher', 'staff']);

function round2(n: number): number {
  return Number(n.toFixed(2));
}

/** One priced catalogue line (server-computed rate — never from the body). */
export interface PricedLine {
  productId: string | null;
  name: string;
  sku: string | null;
  qty: number;
  rate: number | null;
  unit: string | null;
  lineTotal: number | null;
}

@Injectable()
export class PrincipalService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    @Inject(CATALOG_DATA) private readonly catalog: CatalogData,
    /**
     * FORM SETTINGS — the tenant's single source of truth (owner ruling
     * 2026-12-19). Injected by the module; the legacy unit specs construct the
     * service with a pool + catalogue only, so the entity routes lazily build
     * one over the SAME pool in that case.
     */
    @Optional() private formSettings?: FormSettingsService,
  ) {}

  /** The Form Settings service, lazily built over the same pool (spec-friendly). */
  private get forms(): FormSettingsService {
    if (!this.formSettings) this.formSettings = new FormSettingsService(this.pool);
    return this.formSettings;
  }

  // ─────────────────────────────── gates ────────────────────────────────────

  /** Deny-before-touch: only a school authority may use this surface. */
  private assertPrincipalRole(user: AuthedUser, action: string): void {
    if (user && PRINCIPAL_ROLES.has(user.role)) return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: `Only a school authority (Principal / Super Principal / Owner) may ${action}`,
    });
  }

  /** Append-only audit row (actor, action, target, tenant snapshot, non-PII meta). */
  private async audit(
    db: Pool | PoolClient,
    user: AuthedUser,
    action: string,
    target: string,
    tenant: string | null,
    meta: Record<string, unknown>,
  ): Promise<void> {
    await db.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [user.sub, action, target, tenant, JSON.stringify(meta)],
    );
  }

  /**
   * Resolve the ONE campus a read should describe (single-school screen):
   * an explicit `?campus=` must be inside the caller's set, otherwise the
   * first allowed campus is used.
   */
  private async readTargetCampus(
    user: AuthedUser,
    campuses: string[],
    campusId?: string | null,
  ): Promise<string> {
    if (campusId) {
      if (!campuses.includes(campusId)) {
        throw new ForbiddenException({
          code: 'NOT_IN_CAMPUS_SCOPE',
          message: 'Campus outside your assigned scope',
        });
      }
      return campusId;
    }
    if (!campuses.length) {
      throw new ForbiddenException({
        code: 'NO_CAMPUS_SCOPE',
        message: 'You have no campus access',
      });
    }
    return campuses[0];
  }

  /**
   * Optional single-campus narrowing for a READ (`?campus=`). A campus outside
   * the caller's allowed set is a 403 — never a widen.
   */
  private narrowCampuses(campuses: string[], campus?: string | null): string[] {
    if (!campus) return campuses;
    if (!campuses.includes(campus)) {
      throw new ForbiddenException({
        code: 'NOT_IN_CAMPUS_SCOPE',
        message: 'Campus outside your assigned scope',
      });
    }
    return [campus];
  }

  // ───────────────────── 1. GET/POST /client/requests ───────────────────────

  /** GET /client/requests — the caller's school order requests (status/date/total). */
  async listRequests(user: AuthedUser, q?: RequestsQueryDto) {
    this.assertPrincipalRole(user, 'read the school order requests');
    const campuses = this.narrowCampuses(await resolveReadCampuses(this.pool, user), q?.campus);
    const status = q?.status && q.status !== 'all' ? q.status : null;
    const r = await this.pool.query(
      `SELECT cr.id, cr.request_no, cr.status, cr.items, cr.note, cr.total_amount,
              cr.currency, cr.decided_at, cr.decision_note, cr.created_at,
              cr.raised_by, u.full_name AS raised_by_name,
              d.full_name AS decided_by_name
         FROM client_order_requests cr
         LEFT JOIN users u ON u.id = cr.raised_by
         LEFT JOIN users d ON d.id = cr.decided_by
        WHERE cr.client_id = ANY($1::uuid[])
          AND ($2::text IS NULL OR cr.status = $2)
        ORDER BY cr.created_at DESC
        LIMIT 200`,
      [campuses, status],
    );
    return {
      data: r.rows.map((x: any) => ({
        id: x.id,
        requestNo: x.request_no,
        status: x.status,
        items: x.items ?? [],
        note: x.note ?? null,
        totalAmount: x.total_amount === null ? null : Number(x.total_amount),
        currency: x.currency,
        raisedBy: x.raised_by ?? null,
        raisedByName: x.raised_by_name ?? null,
        decidedBy: x.decided_by ?? null,
        decidedByName: x.decided_by_name ?? null,
        decidedAt: x.decided_at ?? null,
        decisionNote: x.decision_note ?? null,
        createdAt: x.created_at,
      })),
      meta: { campuses: campuses.length, status: status ?? 'all' },
    };
  }

  /**
   * POST /client/requests — raise an order request (prototype Order builder,
   * `PR_screenNewRequest`). `{items:[{product_id, qty}], note}` is the canonical
   * payload; the flat `{product, qty}` pair is accepted for the older
   * single-item callers and is stored unpriced (no catalogue rate invented).
   */
  async createRequest(user: AuthedUser, dto: CreateClientRequestDto) {
    this.assertPrincipalRole(user, 'raise a school order request');
    const campusId = await resolveWriteCampus(this.pool, user, dto.campusId ?? null);
    const lines = this.resolveRequestLines(dto);

    const priced = lines.every((l) => l.rate !== null);
    const total = priced
      ? round2(lines.reduce((s, l) => s + (l.rate as number) * l.qty, 0))
      : null;

    const seq = await this.pool.query(`SELECT nextval('client_request_no_seq') AS n`);
    const requestNo = `OR-${seq.rows[0].n}`;

    const r = await this.pool.query(
      `INSERT INTO client_order_requests
         (client_id, request_no, status, items, note, total_amount, currency, raised_by)
       VALUES ($1, $2, 'pending', $3::jsonb, $4, $5, 'INR', $6)
       RETURNING id, request_no, status, items, note, total_amount, currency, created_at`,
      [campusId, requestNo, JSON.stringify(lines), dto.note ?? null, total, user.sub],
    );
    const row = r.rows[0];

    await this.audit(this.pool, user, 'client_order_request.created',
      `client_order_request:${row.id}`, campusId, {
        request_no: requestNo,
        lines: lines.length,
        units: lines.reduce((s, l) => s + l.qty, 0),
        total_amount: total,
        priced,
      });

    return {
      data: {
        id: row.id,
        requestNo: row.request_no,
        status: row.status,
        items: row.items ?? [],
        note: row.note ?? null,
        totalAmount: row.total_amount === null ? null : Number(row.total_amount),
        currency: row.currency,
        createdAt: row.created_at,
      },
      meta: { campusId, priced, note: priced ? null : 'one or more lines carry no catalogue rate' },
    };
  }

  // ───────────────────── 2. POST /client/orders (checkout) ──────────────────

  /**
   * POST /client/orders — the checkout's final step (prototype
   * `PR_screenCheckout`: cart → address → bill → pay → done).
   *
   * Creates the REAL chain the school can track afterwards: a project + a
   * `print_orders` row (status `draft` — placed, awaiting the vendor/confirmation
   * step) plus the checkout detail row (cart + delivery address + payment method).
   * It does NOT confirm the order and does NOT charge anything: C8 issues the
   * advance invoice when a print order is CONFIRMED, and C87 forbids marking a
   * payment paid outside a server-verified gateway callback. The response says so
   * explicitly instead of faking a payment.
   */
  async placeOrder(user: AuthedUser, dto: CreateClientOrderDto) {
    this.assertPrincipalRole(user, 'place a school order');
    const campusId = await resolveWriteCampus(this.pool, user, dto.campusId ?? null);
    const lines = this.resolveCatalogueLines(dto.items);

    const subtotal = round2(lines.reduce((s, l) => s + (l.rate as number) * l.qty, 0));
    const total = subtotal; // no tax computed here; GST is invoiced at confirmation
    const paymentMethod = dto.paymentMethod ?? 'cod';
    const address = this.normaliseAddress(dto.address);

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const projectName = `${lines[0].name} × ${lines.reduce((s, l) => s + l.qty, 0)} (school order)`;
      const proj = await client.query(
        `INSERT INTO projects (client_id, name, product_kind, status, created_by)
         VALUES ($1, $2, 'id_card', 'draft', $3) RETURNING id`,
        [campusId, projectName, user.sub],
      );
      const projectId = proj.rows[0].id;

      const cnt = await client.query(`SELECT count(*)::int AS n FROM print_orders`);
      const orderNo = nextOrderNoValue(cnt.rows[0].n);
      const po = await client.query(
        `INSERT INTO print_orders (project_id, order_no, version, status)
         VALUES ($1, $2, 1, 'draft') RETURNING id, order_no, status, created_at`,
        [projectId, orderNo],
      );
      const printOrderId = po.rows[0].id;

      const co = await client.query(
        `INSERT INTO client_order_checkouts
           (client_id, project_id, print_order_id, order_no, status, items, address,
            payment_method, subtotal, total_amount, currency, note, created_by)
         VALUES ($1,$2,$3,$4,'draft',$5::jsonb,$6::jsonb,$7,$8,$9,'INR',$10,$11)
         RETURNING id, order_no, status, created_at`,
        [campusId, projectId, printOrderId, orderNo, JSON.stringify(lines),
         JSON.stringify(address), paymentMethod, subtotal, total, dto.note ?? null, user.sub],
      );
      const row = co.rows[0];

      await this.audit(client, user, 'client_order.placed',
        `print_order:${printOrderId}`, campusId, {
          checkout_id: row.id,
          order_no: orderNo,
          project_id: projectId,
          amount_total: total,
          units: lines.reduce((s, l) => s + l.qty, 0),
          payment_method: paymentMethod,
          charged: false,
          items: lines.map((l) => ({ product_id: l.productId, sku: l.sku, qty: l.qty, rate: l.rate })),
        });

      await client.query('COMMIT');

      return {
        data: {
          id: row.id,
          orderNo: row.order_no,
          status: row.status,
          projectId,
          printOrderId,
          amount: total,
          subtotal,
          currency: 'INR',
          items: lines,
          address,
          paymentMethod,
          note: dto.note ?? null,
          createdAt: row.created_at,
          // Honest money state: nothing was charged and nothing was invoiced.
          payment: {
            status: 'not_charged',
            reason:
              'C87 — only a server-verified gateway callback marks a payment paid. The advance ' +
              'invoice is issued when the print order is confirmed (C8).',
          },
        },
        meta: { campusId, charged: false, invoiced: false },
      };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  // ──────────── 3. GET/PUT /school/attendance-alerts (+ /log) ───────────────

  /** GET /school/attendance-alerts — per-campus alert configuration. */
  async getAttendanceAlerts(user: AuthedUser, campusId?: string | null) {
    this.assertPrincipalRole(user, 'read the attendance alert settings');
    const campuses = await resolveReadCampuses(this.pool, user);
    const target = await this.readTargetCampus(user, campuses, campusId);
    const r = await this.pool.query(
      `SELECT client_id, settings, updated_by, updated_at
         FROM attendance_alert_settings WHERE client_id = $1`,
      [target],
    );
    const row = r.rows[0];
    const settings = this.mergeAlertSettings(row?.settings ?? {});
    return {
      data: {
        clientId: target,
        settings,
        configured: !!row,
        updatedBy: row?.updated_by ?? null,
        updatedAt: row?.updated_at ?? null,
      },
      meta: { campuses: campuses.length, defaulted: !row },
    };
  }

  /** PUT /school/attendance-alerts — save the toggles/thresholds for a campus. */
  async saveAttendanceAlerts(user: AuthedUser, dto: AttendanceAlertsDto) {
    this.assertPrincipalRole(user, 'change the attendance alert settings');
    const campusId = await resolveWriteCampus(this.pool, user, dto.campusId ?? null);
    const clean = this.validateAlertSettings(dto.settings);
    const settings = this.mergeAlertSettings(clean);

    const r = await this.pool.query(
      `INSERT INTO attendance_alert_settings (client_id, settings, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3, now())
       ON CONFLICT (client_id) DO UPDATE
         SET settings = EXCLUDED.settings,
             updated_by = EXCLUDED.updated_by,
             updated_at = now()
       RETURNING client_id, settings, updated_by, updated_at`,
      [campusId, JSON.stringify(settings), user.sub],
    );
    const row = r.rows[0];

    await this.audit(this.pool, user, 'attendance_alerts.updated',
      `attendance_alert_settings:${campusId}`, campusId, {
        keys: Object.keys(clean),
        master: settings.master,
        statuses_on: ALERT_STATUS_KEYS.filter((k) => settings.on?.[k] === true),
      });

    return {
      data: {
        clientId: row.client_id,
        settings: this.mergeAlertSettings(row.settings ?? {}),
        configured: true,
        updatedBy: row.updated_by ?? null,
        updatedAt: row.updated_at,
      },
      meta: { campuses: 1, defaulted: false },
    };
  }

  /**
   * GET /school/attendance-alerts/log — what was actually sent. No SMS/call
   * sender writes to this table yet, so an unconfigured school answers an empty
   * list with `available:true, count:0` (never a sample send).
   */
  async attendanceAlertLog(user: AuthedUser, limit = 50) {
    this.assertPrincipalRole(user, 'read the attendance alert log');
    const campuses = await resolveReadCampuses(this.pool, user);
    const r = await this.pool.query(
      `SELECT id, student_id, status, channel, phone_masked, sent_at, meta
         FROM attendance_alert_log
        WHERE client_id = ANY($1::uuid[])
        ORDER BY sent_at DESC
        LIMIT $2`,
      [campuses, limit],
    );
    return {
      data: r.rows.map((x: any) => ({
        id: String(x.id),
        studentId: x.student_id ?? null,
        status: x.status ?? null,
        channel: x.channel ?? null,
        phoneMasked: x.phone_masked ?? null,
        sentAt: x.sent_at,
        meta: x.meta ?? null,
      })),
      meta: { campuses: campuses.length, count: r.rows.length, available: true },
    };
  }

  // ──────────────────── 4. GET /school/activity (audit) ─────────────────────

  /**
   * GET /school/activity — school-scoped audit trail (prototype `activity`).
   * Platform `GET /audit` is `@RequireScope('platform')` and answers a Principal
   * 403, so this read surfaces the SAME `audit_events` rows filtered to the
   * caller's campuses. READ-ONLY: never writes or mutates the log (C6).
   *
   * `audit_events.tenant` is a label, not a foreign key, and the codebase writes
   * it in three shapes (`<clientId>`, `client:<clientId>`, `schools:<id,id>`),
   * so the campus filter matches all of them plus `meta->>'client_id'`.
   */
  async activity(user: AuthedUser, q?: ActivityQueryDto) {
    this.assertPrincipalRole(user, 'read the school activity log');
    const campuses = this.narrowCampuses(await resolveReadCampuses(this.pool, user), q?.campus);
    const limit = q?.limit ?? 50;
    const labels = campuses.map((c) => `client:${c}`);
    const actionPrefix = q?.action ? `${q.action}%` : null;
    const actorId = q?.actor ?? null;

    const filter = `(ae.tenant = ANY($1::text[])
                      OR ae.tenant = ANY($2::text[])
                      OR ae.meta->>'client_id' = ANY($1::text[])
                      OR EXISTS (SELECT 1 FROM unnest($1::text[]) AS c
                                  WHERE ae.tenant LIKE 'schools:%' || c || '%'))`;

    const r = await this.pool.query(
      `SELECT ae.id, ae.action, ae.target, ae.tenant, ae.meta, ae.created_at,
              u.id AS actor_id, u.full_name AS actor_name, u.email AS actor_email,
              (SELECT ro.key FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id
                WHERE ur.user_id = u.id ORDER BY ro.key LIMIT 1) AS actor_role
         FROM audit_events ae
         LEFT JOIN users u ON u.id = ae.actor_id
        WHERE ${filter}
          AND ($3::text IS NULL OR ae.action LIKE $3)
          AND ($4::uuid IS NULL OR ae.actor_id = $4)
        ORDER BY ae.created_at DESC
        LIMIT $5`,
      [campuses, labels, actionPrefix, actorId, limit],
    );

    const stats = await this.pool.query(
      `SELECT count(*)::int AS events,
              count(*) FILTER (WHERE ae.action LIKE '%login%')::int AS sign_ins,
              count(*) FILTER (WHERE ae.action LIKE '%restrict%'
                                  OR ae.action LIKE '%deactivat%'
                                  OR ae.action LIKE '%force_logout%')::int AS access_changes
         FROM audit_events ae
        WHERE ae.created_at >= now() - interval '7 days'
          AND ${filter}`,
      [campuses, labels],
    );

    return {
      data: r.rows.map((x: any) => ({
        id: String(x.id),
        action: x.action,
        target: x.target ?? null,
        tenant: x.tenant ?? null,
        actor: x.actor_id
          ? { id: x.actor_id, name: x.actor_name ?? null, email: x.actor_email ?? null, role: x.actor_role ?? null }
          : null,
        meta: x.meta ?? null,
        at: x.created_at,
      })),
      meta: {
        campuses: campuses.length,
        count: r.rows.length,
        limit,
        stats: stats.rows[0] ?? { events: 0, sign_ins: 0, access_changes: 0 },
      },
    };
  }

  // ─────────────────── 5. GET /school/recognition ───────────────────────────

  /**
   * GET /school/recognition — the prototype's social screen feed.
   *
   * DECISION (recorded, not silently invented): EdumID has no
   * recognition/achievement table and no write source for one, so the route
   * answers an explicit honest-empty (`available:false`) instead of serving the
   * prototype's 8 mock cards. The query is already forward-compatible: the day an
   * approved `school_recognitions` table exists, the same route serves its rows.
   */
  async recognition(user: AuthedUser) {
    this.assertPrincipalRole(user, 'read the school recognition feed');
    const campuses = await resolveReadCampuses(this.pool, user);

    const t = await this.pool.query(`SELECT to_regclass('public.school_recognitions') AS t`);
    if (!t.rows[0]?.t) {
      return {
        data: [],
        meta: {
          available: false,
          reason: 'recognition_not_tracked',
          campuses: campuses.length,
          note:
            'No recognition/achievement table or write source exists in EdumID yet, so no feed ' +
            'is shown. Nothing is fabricated; the route serves real rows as soon as such a ' +
            'source is approved and created.',
        },
      };
    }

    const r = await this.pool.query(
      `SELECT id, title, who, achievement, badge, created_at
         FROM school_recognitions
        WHERE client_id = ANY($1::uuid[])
        ORDER BY created_at DESC
        LIMIT 100`,
      [campuses],
    );
    return {
      data: r.rows.map((x: any) => ({
        id: x.id,
        title: x.title,
        who: x.who,
        achievement: x.achievement ?? null,
        badge: x.badge ?? null,
        createdAt: x.created_at,
      })),
      meta: { available: true, campuses: campuses.length, count: r.rows.length },
    };
  }

  // ─────────────── GET/PUT /school/forms/:id (Form Settings) ─────────────
  //
  // :id is either an ENTITY SLUG (`students` | `teachers` | `staff`) or the
  // campus's form_settings row uuid (the legacy app flow: GET /forms → id →
  // GET /school/forms/:id). Owner ruling 2026-12-19: this document is the ONE
  // source of truth — View settings, card view, the Edit/Add form, the ID-card
  // design, production and print all read it (see FormSettingsService).

  /** Roles that may READ a form document, and which entity their token scopes. */
  private static readonly FORM_READ_ROLES = new Set([
    'school_admin', 'super_principal', 'admin', 'super_admin',
    'vice_principal', 'school_coordinator', 'teacher', 'staff',
  ]);

  /** A non-authority role reads exactly ONE entity — its own. */
  private static readonly FORM_READ_ENTITY: Record<string, EntityKey> = {
    teacher: 'students',
    staff: 'staff',
  };

  /** Role gate for a form-document read; returns the entity a role is pinned to. */
  private assertFormReadRole(user: AuthedUser, entity: EntityKey | null): EntityKey | null {
    if (!user || !PrincipalService.FORM_READ_ROLES.has(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only a school role may read the school form settings',
      });
    }
    const pinned = PrincipalService.FORM_READ_ENTITY[user.role] ?? null;
    if (pinned && entity && entity !== pinned) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: `A ${user.role} may read the ${pinned} form settings only`,
      });
    }
    return pinned;
  }

  /**
   * GET /school/forms/:id — one campus's Form Settings document.
   * Entity slug → the canonical entity doc (`key,label,type,show,required,
   * locked,options`) + the stored document the app already speaks. Legacy uuid
   * → the stored row (unchanged contract). Teacher/staff read their own entity
   * read-only; the write route stays school-authority only.
   */
  async getForm(user: AuthedUser, id: string) {
    const entity = entityFromSlug(id);
    const pinned = this.assertFormReadRole(user, entity);
    // A row uuid is school-authority only; a garbage id is a clean 404 — both
    // refused before any query (empty-not-leak, no id oracle).
    if (!entity && pinned) throw new NotFoundException({ code: 'FORM_NOT_FOUND' });
    if (!entity) assertUuidId(id, 'FORM_NOT_FOUND');
    const campuses = await resolveReadCampuses(this.pool, user);

    if (entity) {
      // A pinned role may omit nothing: its own entity only.
      const clientId = user.role === 'super_principal'
        ? campuses[0]
        : (campuses.includes(user.client ?? '') ? user.client : campuses[0]);
      if (!clientId) throw new NotFoundException({ code: 'FORM_NOT_FOUND' });
      const doc = await this.forms.entityDoc(clientId, entity);
      return {
        data: {
          id: entity,
          entity,
          tab: doc.doc.tab,
          clientId,
          fields: doc.doc.fields,
          custom: doc.doc.custom,
          admissionMode: doc.doc.admissionMode,
          settings: doc.settings,
          updatedAt: doc.updatedAt,
          readOnly: pinned !== null,
          source: 'form_settings',
        },
      };
    }

    const r = await this.pool.query(
      `SELECT id, client_id, settings, updated_at
         FROM form_settings
        WHERE id = $1 AND client_id = ANY($2::uuid[])`,
      [id, campuses],
    );
    if (!r.rows.length) throw new NotFoundException({ code: 'FORM_NOT_FOUND' });
    const row = r.rows[0];
    return {
      data: {
        id: row.id,
        clientId: row.client_id,
        settings: row.settings ?? {},
        updatedAt: row.updated_at,
      },
    };
  }

  /**
   * GET /school/forms — all three entity documents of the caller's campus in
   * one read (Form Settings screen: the Students / Teachers / Staff tabs).
   * School-authority read; the app's stored document is returned untouched
   * alongside the canonical entity docs so the existing editor keeps working.
   */
  async getForms(user: AuthedUser) {
    this.assertPrincipalRole(user, 'read the school form settings');
    const campuses = await resolveReadCampuses(this.pool, user);
    const clientId = campuses.includes(user.client ?? '') ? (user.client as string) : campuses[0];
    if (!clientId) throw new NotFoundException({ code: 'FORM_NOT_FOUND' });
    const docs = await this.forms.allEntityDocs(clientId);
    const raw = await this.forms.rawSettings(clientId);
    return {
      data: {
        clientId,
        settings: raw?.settings ?? {},
        updatedAt: raw?.updatedAt ?? null,
        entities: {
          students: docs.students,
          teachers: docs.teachers,
          staff: docs.staff,
        },
        source: 'form_settings',
      },
    };
  }

  /**
   * PUT /school/forms/:id — persist the Form Settings document server-side so
   * every Principal/Super Principal of the campus reads the SAME config (PRS
   * 14.3), and every design/print surface reads the same fields.
   *
   *  • entity slug  → write THAT entity's document (validated canonical shape;
   *    a locked field turned off/removed → 409 FIELD_LOCKED with the field key).
   *  • legacy uuid  → the original whole-document write (unchanged contract).
   * Row-targeted uuid: a form id outside the caller's campus set → 404
   * (isolation by "not found", never a 403 that confirms it exists).
   */
  async saveForm(user: AuthedUser, id: string, dto: FormSettingsDto) {
    this.assertPrincipalRole(user, 'change the school form settings');
    const entity = entityFromSlug(id);
    if (!entity) assertUuidId(id, 'FORM_NOT_FOUND'); // clean 404 before any query
    const campuses = await resolveReadCampuses(this.pool, user);

    if (entity) {
      const clientId = campuses.includes(user.client ?? '') ? (user.client as string) : campuses[0];
      if (!clientId) throw new NotFoundException({ code: 'FORM_NOT_FOUND' });
      const saved = await this.forms.saveEntityDoc(clientId, entity, dto.settings as any);
      await this.audit(this.pool, user, 'school.form_settings.updated',
        `form_settings:${clientId}:${entity}`, clientId, {
          entity,
          visible: saved.doc.fields.filter((f) => f.show).map((f) => f.key),
          required: saved.doc.fields.filter((f) => f.required && f.show).map((f) => f.key),
          locked: saved.doc.fields.filter((f) => f.locked).map((f) => f.key),
          custom: saved.doc.custom.length,
        });
      return {
        data: {
          id: entity,
          entity,
          tab: saved.doc.tab,
          clientId,
          fields: saved.doc.fields,
          custom: saved.doc.custom,
          admissionMode: saved.doc.admissionMode,
          settings: (await this.forms.entityDoc(clientId, entity)).settings,
          updatedAt: saved.updatedAt,
          source: 'form_settings',
        },
      };
    }

    assertUuidId(id, 'FORM_NOT_FOUND');
    const clean = this.validateFormSettings(dto.settings as Record<string, unknown>);
    const r = await this.pool.query(
      `UPDATE form_settings
          SET settings = $2::jsonb, updated_at = now()
        WHERE id = $1 AND client_id = ANY($3::uuid[])
        RETURNING id, client_id, settings, updated_at`,
      [id, JSON.stringify(clean), campuses],
    );
    if (!r.rows.length) throw new NotFoundException({ code: 'FORM_NOT_FOUND' });
    const row = r.rows[0];

    await this.audit(this.pool, user, 'school.form_settings.updated',
      `form_settings:${row.id}`, row.client_id, {
        admn: (clean as any).admn ?? null,
        tabs: Object.keys(((clean as any).fields ?? {}) as Record<string, unknown>),
        custom_counts: Object.fromEntries(
          Object.entries(((clean as any).custom ?? {}) as Record<string, unknown[]>)
            .map(([k, v]) => [k, Array.isArray(v) ? v.length : 0]),
        ),
      });

    return {
      data: { id: row.id, clientId: row.client_id, settings: row.settings ?? {}, updatedAt: row.updated_at },
    };
  }

  // ─────────────────────────── internals ────────────────────────────────────

  /** Validate + price catalogue lines (purchasable only, MOQ enforced). */
  private resolveCatalogueLines(items: RequestItemDto[]): PricedLine[] {
    const lines: PricedLine[] = [];
    for (const it of items ?? []) {
      const item: CatalogItem | null = this.catalog.byId(it.product_id);
      if (!item) {
        throw new BadRequestException({
          code: 'INVALID_ITEM',
          message: `Unknown product ${it.product_id}`,
        });
      }
      if (!isPurchasable(item)) {
        throw new BadRequestException({
          code: 'NOT_PURCHASABLE',
          message: `${item.id} (${item.status}) is not available for order`,
        });
      }
      const rate = publicRate(item);
      const moq = item.moq ?? 1;
      if (it.qty < moq) {
        throw new BadRequestException({
          code: 'BELOW_MOQ',
          message: `${item.id} requires a minimum quantity of ${moq}`,
        });
      }
      lines.push({
        productId: item.id,
        name: item.name,
        sku: item.sku ?? null,
        qty: it.qty,
        rate,
        unit: item.unit ?? null,
        lineTotal: round2(rate * it.qty),
      });
    }
    if (!lines.length) {
      throw new BadRequestException({ code: 'EMPTY_REQUEST', message: 'At least one line is required' });
    }
    return lines;
  }

  /** Request lines: priced catalogue lines, or the legacy flat product/qty pair. */
  private resolveRequestLines(dto: CreateClientRequestDto): PricedLine[] {
    if (dto.items && dto.items.length) return this.resolveCatalogueLines(dto.items);
    const product = (dto.product ?? '').trim();
    const qty = Number.parseInt(String(dto.qty ?? '').replace(/[^\d]/g, ''), 10);
    if (!product || !Number.isFinite(qty) || qty <= 0) {
      throw new BadRequestException({
        code: 'EMPTY_REQUEST',
        message: 'Send items:[{product_id, qty}] (catalogue lines) or product + qty',
      });
    }
    return [{ productId: null, name: product, sku: null, qty, rate: null, unit: null, lineTotal: null }];
  }

  /** Trim/normalise the prototype's delivery-address fields. */
  private normaliseAddress(a: any): Record<string, string | null> {
    return {
      name: String(a.name).trim(),
      line1: String(a.line1).trim(),
      line2: a.line2 ? String(a.line2).trim() : null,
      city: String(a.city).trim(),
      state: a.state ? String(a.state).trim() : null,
      pin: String(a.pin).trim(),
      phone: String(a.phone).replace(/[^\d+]/g, ''),
    };
  }

  /**
   * Validate the alert document: unknown keys and wrong types are a 400, so a
   * client can never write an arbitrary blob into a settings row.
   */
  private validateAlertSettings(input: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input ?? {})) {
      if ((ALERT_BOOL_KEYS as readonly string[]).includes(key)) {
        if (typeof value !== 'boolean') {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: `${key} must be a boolean`,
          });
        }
        out[key] = value;
      } else if ((ALERT_TIME_KEYS as readonly string[]).includes(key)) {
        out[key] = this.normTime(value, key);
      } else if ((ALERT_STR_KEYS as readonly string[]).includes(key)) {
        if (value !== null && typeof value !== 'string') {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: `${key} must be a string or null`,
          });
        }
        if (typeof value === 'string' && value.length > 200) {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: `${key} is too long (max 200)`,
          });
        }
        out[key] = value;
      } else if (key === 'on') {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: 'on must be an object {Present, Absent, Leave}',
          });
        }
        const on: Record<string, boolean> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
          if (!(ALERT_STATUS_KEYS as readonly string[]).includes(k)) {
            throw new BadRequestException({
              code: 'INVALID_SETTINGS',
              message: `on.${k} is not a known attendance status`,
            });
          }
          if (typeof v !== 'boolean') {
            throw new BadRequestException({
              code: 'INVALID_SETTINGS',
              message: `on.${k} must be a boolean`,
            });
          }
          on[k] = v;
        }
        out.on = on;
      } else {
        throw new BadRequestException({
          code: 'INVALID_SETTINGS',
          message: `${key} is not a known attendance-alert setting`,
        });
      }
    }
    return out;
  }

  /** Merge a stored/partial document over the documented defaults. */
  private mergeAlertSettings(stored: Record<string, unknown>): Record<string, unknown> {
    const on = {
      ...ATTENDANCE_ALERT_DEFAULTS.on,
      ...((stored?.on as Record<string, boolean>) ?? {}),
    };
    return { ...ATTENDANCE_ALERT_DEFAULTS, ...(stored ?? {}), on };
  }

  /** Accept `HH:MM` (24h) or the prototype's `h:mm AM/PM`; store 24h `HH:MM`. */
  private normTime(value: unknown, key: string): string {
    if (typeof value !== 'string') {
      throw new BadRequestException({
        code: 'INVALID_SETTINGS',
        message: `${key} must be a time string (HH:MM)`,
      });
    }
    const raw = value.trim();
    const m24 = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(raw);
    if (m24) return raw;
    const m12 = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i.exec(raw);
    if (m12) {
      let h = Number(m12[1]) % 12;
      if (m12[3].toUpperCase() === 'PM') h += 12;
      return `${String(h).padStart(2, '0')}:${m12[2]}`;
    }
    throw new BadRequestException({
      code: 'INVALID_SETTINGS',
      message: `${key} must be a time (HH:MM or h:mm AM/PM)`,
    });
  }

  /**
   * Validate the Form Settings document the app stores (mobile
   * `FormSettings.toJson`: admn + fields.{student,teacher,staff} +
   * custom.{student,teacher,staff}). Unknown keys/types → 400 INVALID_SETTINGS.
   */
  private validateFormSettings(input: Record<string, unknown>): Record<string, unknown> {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException({ code: 'INVALID_SETTINGS' });
    }
    const allowed = new Set(['admn', 'tab', 'fields', 'custom']);
    for (const key of Object.keys(input)) {
      if (!allowed.has(key)) {
        throw new BadRequestException({
          code: 'INVALID_SETTINGS',
          message: `${key} is not a known form-settings key`,
        });
      }
    }

    const out: Record<string, unknown> = {};

    if (input.admn !== undefined) {
      if (input.admn !== 'auto' && input.admn !== 'manual') {
        throw new BadRequestException({
          code: 'INVALID_SETTINGS',
          message: 'admn must be "auto" or "manual"',
        });
      }
      out.admn = input.admn;
    }
    if (input.tab !== undefined) {
      if (typeof input.tab !== 'string' || !ROLE_TABS.has(input.tab)) {
        throw new BadRequestException({
          code: 'INVALID_SETTINGS',
          message: 'tab must be student | teacher | staff',
        });
      }
      out.tab = input.tab;
    }

    if (input.fields !== undefined) {
      const fields = input.fields;
      if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
        throw new BadRequestException({
          code: 'INVALID_SETTINGS',
          message: 'fields must be an object keyed by student | teacher | staff',
        });
      }
      const clean: Record<string, unknown[]> = {};
      for (const [tab, list] of Object.entries(fields as Record<string, unknown>)) {
        if (!ROLE_TABS.has(tab)) {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: `fields.${tab} is not a role tab`,
          });
        }
        if (!Array.isArray(list)) {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: `fields.${tab} must be an array`,
          });
        }
        clean[tab] = list.map((f: any, i: number) => {
          if (!f || typeof f !== 'object' || Array.isArray(f)) {
            throw new BadRequestException({
              code: 'INVALID_SETTINGS',
              message: `fields.${tab}[${i}] must be an object`,
            });
          }
          const k = typeof f.k === 'string' ? f.k.trim() : '';
          if (!k) {
            throw new BadRequestException({
              code: 'INVALID_SETTINGS',
              message: `fields.${tab}[${i}].k is required`,
            });
          }
          for (const flag of ['on', 'req', 'lock']) {
            if (f[flag] !== undefined && typeof f[flag] !== 'boolean') {
              throw new BadRequestException({
                code: 'INVALID_SETTINGS',
                message: `fields.${tab}[${i}].${flag} must be a boolean`,
              });
            }
          }
          return {
            k,
            label: typeof f.label === 'string' ? f.label : k,
            on: f.on ?? true,
            req: f.req ?? false,
            lock: f.lock ?? false,
          };
        });
      }
      out.fields = clean;
    }

    if (input.custom !== undefined) {
      const custom = input.custom;
      if (!custom || typeof custom !== 'object' || Array.isArray(custom)) {
        throw new BadRequestException({
          code: 'INVALID_SETTINGS',
          message: 'custom must be an object keyed by student | teacher | staff',
        });
      }
      const clean: Record<string, unknown[]> = {};
      for (const [tab, list] of Object.entries(custom as Record<string, unknown>)) {
        if (!ROLE_TABS.has(tab)) {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: `custom.${tab} is not a role tab`,
          });
        }
        if (!Array.isArray(list)) {
          throw new BadRequestException({
            code: 'INVALID_SETTINGS',
            message: `custom.${tab} must be an array`,
          });
        }
        clean[tab] = list.map((f: any, i: number) => {
          if (!f || typeof f !== 'object' || Array.isArray(f)) {
            throw new BadRequestException({
              code: 'INVALID_SETTINGS',
              message: `custom.${tab}[${i}] must be an object`,
            });
          }
          const label = typeof f.label === 'string' ? f.label.trim() : '';
          if (!label) {
            throw new BadRequestException({
              code: 'INVALID_SETTINGS',
              message: `custom.${tab}[${i}].label is required`,
            });
          }
          const type = typeof f.type === 'string' ? f.type : 'Text';
          if (!CUSTOM_FIELD_TYPES.has(type)) {
            throw new BadRequestException({
              code: 'INVALID_SETTINGS',
              message: `custom.${tab}[${i}].type "${type}" is not a supported field type`,
            });
          }
          const options = Array.isArray(f.options) ? f.options.map((o: unknown) => String(o)) : [];
          return {
            id: typeof f.id === 'string' && f.id ? f.id : `${tab}-${i}`,
            label,
            type,
            options,
            on: f.on ?? true,
            req: f.req ?? false,
          };
        });
      }
      out.custom = clean;
    }

    return out;
  }
}
