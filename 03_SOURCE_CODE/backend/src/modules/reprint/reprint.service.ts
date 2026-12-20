import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { CardEventsService } from '../school/card-events.service';
import {
  BillReprintDto,
  CancelReprintDto,
  CHARGE_RESPONSIBILITIES,
  ChargeResponsibility,
  CreateReprintDto,
  ListReprintsQuery,
  RateSource,
  REPRINT_REASONS,
  ReprintReason,
  ResolveReprintDto,
  SchoolApproveReprintDto,
  SetReprintRateDto,
} from './reprint.dto';

/**
 * Reprint workflow (PRS §3.7 C31/C38/C57; school-side approval C25).
 *
 * Implemented EXACTLY as approved — no invented reasons, responsibilities, rates
 * or states.
 *
 *  • C31  A QC failure is recorded (Production Manager / authorised QC Inspector)
 *         with reason, affected quantity, evidence and responsible stage, and a
 *         disposition of Rework|Reprint|Scrap|Hold. A REPRINT REQUEST therefore
 *         REFERENCES an already-recorded failure (order + original student); it
 *         never re-records the QC decision. Failed quantities cannot be marked
 *         completed/dispatched (enforced in the production module). Every quantity
 *         adjustment is audited (reprint_audit.action='adjustment').
 *  • C38  COST TABLE — Printing/production defect = FREE replacement for the
 *         school. EdumID/Vendor/Sub Vendor mistake = the responsible operational
 *         party. School/Teacher data error after proof approval = the school.
 *         Lost/damaged card, changed photo, duplicate request = school (or
 *         student). Courier damage/loss = EdumID OR the logistics party.
 *         Responsibility UNCLEAR = HOLD for investigation and DO NOT finalise
 *         charges. Record reason, quantity, requester, approver; include FREE
 *         replacements in reports; track CUSTOMER BILLING separately from
 *         INTERNAL COST LIABILITY.
 *  • C57  PRICING — Super Admin sets platform default rates + rules. A Main
 *         Vendor sets its OWN rates WITHIN Super Admin limits (unit_price <=
 *         platform max_price). A Sub Vendor uses its Main Vendor's approved
 *         rates and sets NONE. The school must be TOLD the charge + reason
 *         BEFORE confirming a billable reprint. Verified production defects and
 *         operational mistakes are NOT charged to the school. Approvals, rate
 *         changes and adjustments are audited.
 *
 * MIXED-ACTOR ISOLATION (C51 tasks/commission precedent): these routes are used by
 * Super Admin (platform), Main Vendor, Sub Vendor AND school-side callers. Vendor
 * tokens carry `client: null` and school tokens carry `vendor: null`, so a
 * ScopeGuard `@RequireScope(...)` would 403 one side or the other — therefore NO
 * scope decorator is declared and ALL tenant/authority rules are enforced HERE,
 * server-side, on the VERIFIED token role/claims. A body/query client_id or
 * vendor_id is NEVER trusted for scoping.
 *
 * RESPONSIBILITY→BILLABLE MAP (C38, implemented in responsibilityForReason):
 *   production_defect  → vendor   , billable=false (free to school)
 *   edumid_mistake     → edumid   , billable=false
 *   vendor_mistake     → vendor   , billable=false
 *   subvendor_mistake  → subvendor, billable=false
 *   school_data_error  → school   , billable=true  (only once school told charge+reason)
 *   lost_damaged       → school   , billable=true  (school-or-student → school)
 *   changed_photo      → school   , billable=true
 *   duplicate_request  → school   , billable=true
 *   courier_damage     → logistics, billable=false (C38 tie: edumid OR logistics)
 *   courier_loss       → logistics, billable=false (C38 tie: edumid OR logistics)
 *   delivery_discrepancy→ vendor,   billable=false (marked delivered but not received → vendor fault)
 *   other / unclear    → held     , billable=false, charges NOT finalised (status=hold)
 * Only a school-responsible reprint is ever billable, and ONLY once the school has
 * been told the charge + reason (C57) via `charge_communicated`.
 *
 * AMBIGUITY (documented, not invented): C38 makes courier damage/loss either
 * EdumID's or the logistics party's liability without fixing which. The service
 * DEFAULTS to 'logistics' and permits the approver to override to 'edumid' (and
 * only that) — never to the school. C25's school-side Principal approval is a
 * separate school-side step recorded upstream in the requester flow; THIS resolve
 * endpoint performs the C38 charge-liability + C57 rate assignment, which needs
 * vendor/platform rate context, so it is restricted to Super Admin + vendor-side
 * approvers. If the owner wants the Principal to perform charge assignment too,
 * that is a change to record — not invented here.
 */
@Injectable()
export class ReprintService {
  /** Roles allowed to RESOLVE (assign C38 liability) / BILL / set rates. */
  private static readonly APPROVER_ROLES = [
    'super_admin',
    'main_vendor',
    'vendor_admin',
    'sub_vendor',
    'production_manager',
  ];

  /**
   * School-side roles allowed to RAISE a reprint request (C31/C38). A school
   * reprint is a school-OFFICE action (owner permission spec, 2026-12-14):
   * Student / Parent / Staff / Teacher may NOT raise a school reprint — they
   * are not the school's reprint requesters. A vendor (isVendor) and Super
   * Admin are handled separately in create().
   */
  private static readonly SCHOOL_REQUESTER_ROLES = [
    'school_admin',
    'super_principal',
    'admin',
    'vice_principal',
    'school_coordinator',
  ];

  /**
   * School-side roles allowed to school-APPROVE a reprint (C1=A two-stage
   * receipt confirmation). Mirrors the `reprint.school_approve` grant exactly
   * (migration 0033 + 0057): Principal / Super Principal ONLY (vice_principal
   * removed per owner ruling — reprint approval is NOT a VP power).
   * Teacher / Staff / Coordinator / Student / Parent / Driver / VP → 403 —
   * Teacher keeps class card DISTRIBUTION only, never receipt confirmation.
   */
  private static readonly SCHOOL_APPROVER_ROLES = [
    'school_admin',
    'super_principal',
  ];

  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    /** BW3 — append-only card history (optional for the unit specs). */
    private readonly cardEvents?: CardEventsService,
  ) {}

  // ───────────────────────── actor helpers ─────────────────────────

  /**
   * UUID-format guard (empty-not-leak convention). A garbage / non-UUID `:id`
   * path param must 404 (NotFoundException) BEFORE it reaches pg — otherwise the
   * `WHERE r.id = $N` predicate throws `invalid input syntax for type uuid` and
   * the route returns 500. Applied at the TOP of every `:id` mutation, before
   * the role checks, so the 404 is deterministic for every caller. Mirrors the
   * complaints `loadOwn` guard (3c63a7f) and school-data tracking guard (ce6bb0a).
   */
  private assertUuidId(id: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code: 'REPRINT_NOT_FOUND' });
    }
  }

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /** A vendor caller is detected by the `vendor` claim (owner_vendor_id). */
  private isVendor(user: AuthedUser): boolean {
    return !!user?.vendor;
  }

  /** A school-side caller is detected by the `client` claim. */
  private isClient(user: AuthedUser): boolean {
    return !!user?.client;
  }

  /**
   * D-99: a caller is VENDOR-SIDE only when it carries NO `client` claim.
   * Every D-021-provisioned school login carries its school's owner_vendor_id AS
   * the `vendor` claim (measured on :5433: 523 students + 113 school_admins + 1
   * staff), so `isVendor` alone is TRUE for students/parents/school staff. The
   * school claim WINS (D-93/D-98/D-99): a both-claim token is school-side.
   */
  private isVendorSide(user: AuthedUser): boolean {
    return this.isVendor(user) && !this.isClient(user);
  }

  private isApprover(user: AuthedUser): boolean {
    if (this.isSuperAdmin(user)) return true;
    // D-99: `isVendorSide` alone admitted EVERY vendor-scoped role (designer 853,
    // driver 124 on :5433) to the money transitions — `resolve` fixes the C38
    // liability + C57 price and `bill` raises the client invoice. The declared
    // approver set is the policy; a caller carrying a school claim is never one.
    return (
      !this.isClient(user) &&
      (ReprintService.APPROVER_ROLES as readonly string[]).includes(user?.role ?? '')
    );
  }

  /**
   * D-99: the C38 ledger + report belong to the school OFFICE and the vendor
   * side, never to an end recipient. Students/parents read their own record via
   * `GET /student/reprints`; teachers via `GET /teacher/reprint-queue`.
   *
   * OWNER-REVIEW (recorded, not decided here): `teacher` and `staff` keep their
   * PRE-EXISTING own-school read because shipped consoles call this route —
   * `web/src/app/teacher/page.tsx:91` (`listReprints`, teacher's landing console)
   * and `web/src/app/reprint/layout.tsx` (`ACTOR_FROM_ROLE` maps teacher/staff to
   * the school actor; `web/src/app/dashboard/page.tsx:135` gives staff a tile).
   * `scopePredicate` still limits them to their OWN school, exactly as before this
   * ticket. Whether a teacher should read the school-wide C38 charge ledger
   * instead of `GET /teacher/reprint-queue` is an owner call — see the queue note.
   */
  private assertCanReadLedger(user: AuthedUser): void {
    if (this.isSuperAdmin(user) || this.isVendorSide(user)) return;
    const role = user?.role ?? '';
    if ((ReprintService.SCHOOL_REQUESTER_ROLES as readonly string[]).includes(role)) return;
    if (role === 'teacher' || role === 'staff') return; // pre-existing shipped consoles
    throw new ForbiddenException({
      code: 'REPRINT_NOT_PERMITTED',
      message: 'Only the school office, a vendor or Super Admin may read the reprint ledger (C38)',
    });
  }

  /**
   * Shared FROM: a reprint is scoped through order → project → client (robust even
   * when reprint_requests.project_id is null, since order_id is NOT NULL).
   * Migration 0075 made `order_id` NULLABLE for an app-originated request that
   * has no print order yet (a student's own card), so the order join is a LEFT
   * join — an order-less request still belongs to its project/client and must
   * appear in the school's ledger.
   */
  private static readonly BASE_FROM = `
    FROM reprint_requests r
    LEFT JOIN print_orders po ON po.id = r.order_id
    JOIN projects p ON p.id = COALESCE(r.project_id, po.project_id)
    JOIN clients c ON c.id = p.client_id
    LEFT JOIN students s ON s.id = r.original_student_id`;

  /**
   * Server-side tenant predicate on the VERIFIED token (C51/C59). Super Admin → all;
   * a vendor → its own clients + view-only its Sub Vendors' clients (C11); a school
   * → its own client. Anything else → Forbidden. Returns the predicate + params.
   */
  private scopePredicate(user: AuthedUser): { sql: string; params: unknown[] } {
    if (this.isSuperAdmin(user)) return { sql: 'TRUE', params: [] };
    // D-99: the SCHOOL claim wins. A both-claim token (school_admin, coordinator,
    // principal) must never ride the vendor branch — `c.owner_vendor_id = $1`
    // would return every client owned by that vendor (measured: up to 544).
    if (this.isClient(user)) return { sql: 'c.id = $1', params: [user.client] };
    if (this.isVendor(user)) {
      // Own clients, plus VIEW-ONLY the Sub Vendors under this Main Vendor (C11).
      return {
        sql: `(c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1
               OR c.owner_vendor_id IN (SELECT id FROM vendors WHERE parent_vendor_id = $1))`,
        params: [user.vendor],
      };
    }
    throw new ForbiddenException({
      code: 'REPRINT_NOT_PERMITTED',
      message: 'This caller has no reprint scope (C38/C57)',
    });
  }

  /** Tenant check for a single order's client context (create path). */
  private assertCanAccessClient(
    user: AuthedUser,
    ctx: { client_id: string; owner_vendor_id: string; servicing_vendor_id: string | null },
  ): void {
    if (this.isSuperAdmin(user)) return;
    // D-99: the school claim wins — a both-claim school token may only raise a
    // request against its OWN school, never against another client of its vendor.
    if (this.isClient(user)) {
      if (ctx.client_id === user.client) return;
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    }
    if (this.isVendor(user)) {
      // A vendor may raise a request against its OWN or SERVICED clients. Viewing a
      // Sub Vendor's client (C11) is view-only and does NOT extend to raising
      // operational reprint requests.
      if (ctx.owner_vendor_id === user.vendor || ctx.servicing_vendor_id === user.vendor) {
        return;
      }
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    }
    throw new ForbiddenException({ code: 'REPRINT_NOT_PERMITTED', message: 'No reprint scope' });
  }

  // ───────────────────── C38 cost table (verbatim) ─────────────────────

  /**
   * C38 cost table: reason → charge_responsibility. `billable` (charged to the
   * SCHOOL) is derived separately — only a SCHOOL responsibility can be billable,
   * and only once the school has been told the charge + reason (C57).
   */
  private responsibilityForReason(reason: ReprintReason): ChargeResponsibility {
    switch (reason) {
      case 'production_defect':
        return 'vendor'; // printing/production defect → FREE to the school; internal cost on the producer
      case 'edumid_mistake':
        return 'edumid';
      case 'vendor_mistake':
        return 'vendor';
      case 'subvendor_mistake':
        return 'subvendor';
      case 'school_data_error':
        return 'school';
      case 'lost_damaged':
      case 'changed_photo':
      case 'duplicate_request':
        return 'school'; // C38: school or student → billed to the school
      case 'courier_damage':
      case 'courier_loss':
        return 'logistics'; // C38 tie: EdumID OR logistics; default logistics (override to edumid allowed)
      case 'delivery_discrepancy':
        return 'vendor'; // marked delivered but NOT actually delivered → vendor fault → FREE to the school
      case 'other':
      default:
        return 'held'; // responsibility unclear → hold, do NOT finalise charges
    }
  }

  private assertReason(reason: string): void {
    if (!(REPRINT_REASONS as readonly string[]).includes(reason)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: `reason must be one of ${REPRINT_REASONS.join(', ')}`,
      });
    }
  }

  // ───────────────────── C57 rate resolution ─────────────────────

  /**
   * Resolve the applicable unit price for a reprint against a client's PRODUCING
   * vendor (clients.owner_vendor_id), per C57:
   *   • Sub Vendor's client → its Main Vendor's approved rate (rate_source
   *     'mainvendor', then that Main Vendor's 'vendor' rate, then platform).
   *   • Main Vendor's direct client → its own 'vendor' rate, then 'mainvendor',
   *     then platform.
   * Returns null when no active rate is configured at all (C57: the school cannot
   * be billed without a rate, enforced by the caller).
   */
  private async resolveRate(producingVendorId: string): Promise<{ unit_price: number; rate_source: RateSource } | null> {
    const v = await this.pool.query(
      `SELECT kind, parent_vendor_id FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
      [producingVendorId],
    );
    const vend = v.rows[0];
    const isSub = vend?.kind === 'sub_vendor';
    const mainId = isSub ? vend.parent_vendor_id : producingVendorId;
    const chain: Array<{ scope: RateSource; vendor_id: string | null }> = isSub
      ? [
          { scope: 'mainvendor', vendor_id: mainId },
          { scope: 'vendor', vendor_id: mainId },
          { scope: 'platform', vendor_id: null },
        ]
      : [
          { scope: 'vendor', vendor_id: producingVendorId },
          { scope: 'mainvendor', vendor_id: mainId },
          { scope: 'platform', vendor_id: null },
        ];
    for (const step of chain) {
      const r = await this.pool.query(
        `SELECT unit_price FROM reprint_rates
          WHERE active = TRUE AND scope = $1 AND ($2::uuid IS NULL OR vendor_id = $2)
          ORDER BY updated_at DESC LIMIT 1`,
        [step.scope, step.vendor_id],
      );
      if (r.rows[0]) {
        return { unit_price: Number(r.rows[0].unit_price), rate_source: step.scope };
      }
    }
    return null;
  }

  /** The active PLATFORM cap a Main Vendor's rate must respect (C57). */
  private async platformMaxPrice(): Promise<number | null> {
    const r = await this.pool.query(
      `SELECT max_price FROM reprint_rates
        WHERE scope = 'platform' AND active = TRUE AND max_price IS NOT NULL
        ORDER BY created_at DESC LIMIT 1`,
    );
    return r.rows[0] ? Number(r.rows[0].max_price) : null;
  }

  // ───────────────────────── audit (C31/C57) ─────────────────────────

  private async audit(
    reprintId: string | null,
    action: string,
    actorId: string,
    fromStatus: string | null,
    toStatus: string | null,
    detail: Record<string, unknown>,
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO reprint_audit (reprint_id, action, actor_id, from_status, to_status, detail)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [reprintId, action, actorId, fromStatus, toStatus, JSON.stringify(detail)],
    );
  }

  // ───────────────────────── C57 rates ─────────────────────────

  /**
   * POST /reprint/rates — Super Admin sets the PLATFORM default rate (+ max_price
   * cap); a Main Vendor sets its OWN rate (scope 'vendor' for its direct clients,
   * 'mainvendor' for the rate its Sub Vendors inherit) WITHIN the platform cap.
   * A Sub Vendor sets NO rate (C57 — it uses its Main Vendor's). Rate changes are
   * audited (C57).
   */
  async setRate(user: AuthedUser, dto: SetReprintRateDto) {
    let scope: RateSource;
    let vendorId: string | null = null;
    let maxPrice: number | null = null;

    if (this.isSuperAdmin(user)) {
      scope = dto.scope ?? 'platform';
      if (scope !== 'platform') {
        throw new BadRequestException({
          code: 'VALIDATION',
          message: 'A Super Admin sets PLATFORM default rates (C57); vendors set their own',
        });
      }
      if (dto.vendor_id) {
        throw new BadRequestException({
          code: 'VALIDATION',
          message: 'a platform rate must not carry a vendor_id',
        });
      }
      maxPrice = dto.max_price ?? null;
    } else if (this.isVendorSide(user)) {
      const v = await this.pool.query(
        `SELECT kind FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
        [user.vendor],
      );
      if (v.rows[0]?.kind === 'sub_vendor') {
        // C57: a Sub Vendor uses its Main Vendor's approved rates and sets NONE.
        throw new ForbiddenException({
          code: 'RATE_NOT_PERMITTED',
          message: 'A Sub Vendor uses its Main Vendor’s approved rates (C57)',
        });
      }
      scope = dto.scope === 'mainvendor' ? 'mainvendor' : 'vendor';
      vendorId = user.vendor!;
      // C57 limit: a Main Vendor's rate is bounded by the active platform max_price.
      const cap = await this.platformMaxPrice();
      if (cap !== null && Number(dto.unit_price) > cap) {
        throw new BadRequestException({
          code: 'RATE_EXCEEDS_PLATFORM_MAX',
          message: 'A Main Vendor rate may not exceed the platform max_price (C57)',
        });
      }
      maxPrice = cap;
    } else {
      throw new ForbiddenException({
        code: 'RATE_NOT_PERMITTED',
        message: 'Only a Super Admin or a Main Vendor may set reprint rates (C57)',
      });
    }

    const r = await this.pool.query(
      `INSERT INTO reprint_rates (scope, vendor_id, unit_price, max_price, set_by, active)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [scope, vendorId, dto.unit_price, maxPrice, user.sub, dto.active ?? true],
    );
    // C57: rate changes are audited (reprint_id NULL — a rate is not tied to one reprint).
    await this.audit(null, 'rate.change', user.sub, null, null, {
      scope,
      vendor_id: vendorId,
      unit_price: dto.unit_price,
      max_price: maxPrice,
    });
    return { data: this.projectRate(r.rows[0]) };
  }

  /**
   * GET /reprint/rates — ACTIVE rates in the caller's scope (C57). Super Admin sees
   * every active rate; a Main Vendor sees the platform rates PLUS its own; a Sub
   * Vendor sees the platform rates PLUS its MAIN VENDOR's approved rates (it uses
   * those). Inactive rates are never surfaced.
   */
  async listRates(user: AuthedUser, query: { vendor_id?: string }) {
    if (this.isSuperAdmin(user)) {
      const r = query.vendor_id
        ? await this.pool.query(
            `SELECT * FROM reprint_rates WHERE active = TRUE AND (vendor_id = $1 OR scope = 'platform')
             ORDER BY scope, created_at DESC`,
            [query.vendor_id],
          )
        : await this.pool.query(
            `SELECT * FROM reprint_rates WHERE active = TRUE ORDER BY scope, created_at DESC`,
          );
      return { data: r.rows.map((row) => this.projectRate(row)) };
    }
    if (this.isVendorSide(user)) {
      // Which vendor's rates apply to me? A Sub Vendor → its Main Vendor's (C57).
      const v = await this.pool.query(
        `SELECT kind, parent_vendor_id FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
        [user.vendor],
      );
      const vend = v.rows[0];
      const applicableVendorId = vend?.kind === 'sub_vendor' ? vend.parent_vendor_id : user.vendor;
      const r = await this.pool.query(
        `SELECT * FROM reprint_rates
          WHERE active = TRUE AND (scope = 'platform' OR vendor_id = $1)
          ORDER BY scope, created_at DESC`,
        [applicableVendorId],
      );
      return { data: r.rows.map((row) => this.projectRate(row)) };
    }
    throw new ForbiddenException({
      code: 'RATES_NOT_PERMITTED',
      message: 'Only a Super Admin or a vendor may read reprint rates (C57)',
    });
  }

  // ───────────────────── C31/C38 create request ─────────────────────

  /**
   * POST /reprint — raise a reprint request referencing an ALREADY-RECORDED QC
   * failure (C31). Records reason, quantity and the requester (C38); the ORIGINAL
   * order + student are referenced, never re-recorded. Tenant scope is enforced on
   * the VERIFIED token: a school may only request against its own orders, a vendor
   * against its own/serviced clients.
   */
  async create(user: AuthedUser, dto: CreateReprintDto) {
    // TASK-1 / owner permission spec (2026-12-14): a school reprint is raised by
    // the school office, NOT by any client-scoped role. Student / Parent / Staff
    // / Teacher are 403 — previously only the tenant scope (client match) gated
    // this, so a Student/Parent could raise their school's reprint.
    if (
      !this.isSuperAdmin(user) &&
      !this.isVendorSide(user) &&
      !(ReprintService.SCHOOL_REQUESTER_ROLES as readonly string[]).includes(user?.role ?? '')
    ) {
      throw new ForbiddenException({
        code: 'REPRINT_NOT_PERMITTED',
        message: 'Only the school office, a vendor or Super Admin may raise a reprint request (C31/C38)',
      });
    }
    this.assertReason(dto.reason);
    const ord = await this.pool.query(
      `SELECT po.id AS order_id, po.project_id, p.client_id, c.owner_vendor_id, c.servicing_vendor_id
         FROM print_orders po
         JOIN projects p ON p.id = po.project_id
         JOIN clients c ON c.id = p.client_id
        WHERE po.id = $1`,
      [dto.order_id],
    );
    const o = ord.rows[0];
    if (!o) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    this.assertCanAccessClient(user, o);

    const projectId = dto.project_id ?? o.project_id ?? null;
    // C1=A: a school-origin reprint is raised via the app/portal; a vendor caller is
    // always channel 'vendor' (the DTO value is never trusted from a vendor token).
    const channel = this.isClient(user) ? (dto.request_channel ?? 'app') : 'vendor';
    const r = await this.pool.query(
      `INSERT INTO reprint_requests
         (order_id, project_id, original_student_id, reason, quantity, requester_id, status,
          request_channel, sub_reason, evidence_ref)
       VALUES ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9) RETURNING *`,
      [
        dto.order_id,
        projectId,
        dto.original_student_id,
        dto.reason,
        dto.quantity,
        user.sub,
        channel,
        dto.sub_reason ?? null,
        dto.evidence_ref ?? null,
      ],
    );
    await this.audit(r.rows[0].id, 'create', user.sub, null, 'pending', {
      reason: dto.reason,
      quantity: dto.quantity,
      channel,
      sub_reason: dto.sub_reason ?? null,
    });
    // BW3 item 1: a reprint changes that student's card stage → card_events.
    if (r.rows[0].original_student_id) {
      await this.cardEvents?.recordCardEvent({
        studentId: r.rows[0].original_student_id,
        clientId: o.client_id,
        stage: 'reprint',
        status: 'raised',
        actorId: user.sub,
        note: `reprint ${dto.reason} ×${dto.quantity}`,
      });
    }
    return { data: this.projectRequest(r.rows[0]) };
  }

  // ─────────────── C1=A school-side two-stage approval ───────────────

  /**
   * POST /reprint/:id/school-approve — C1=A. The school-side approval is a DISTINCT
   * step: an authorised school approver (school_admin / super_principal, via the
   * reprint.school_approve grant; Super Admin bypasses)
   * signs off on the school's own reprint BEFORE the vendor/Super-Admin `resolve`
   * assigns C38 liability + C57 price. Records school_approved_by/at; the workflow
   * status stays `pending` until the vendor resolve. A school-approve only applies
   * to a school-origin reprint (request_channel app|portal); a vendor-origin
   * reprint has no school step.
   */
  async schoolApprove(user: AuthedUser, id: string, dto: SchoolApproveReprintDto = {}) {
    this.assertUuidId(id);
    // Item 6: receipt confirmation is a Principal/Super Principal power ONLY
    // (mirrors reprint.school_approve grant, mig 0033+0057; Vice Principal
    // removed per owner ruling). Teacher keeps class card DISTRIBUTION — never
    // school receipt confirmation.
    if (
      !this.isSuperAdmin(user) &&
      !(ReprintService.SCHOOL_APPROVER_ROLES as readonly string[]).includes(user?.role ?? '')
    ) {
      throw new ForbiddenException({
        code: 'SCHOOL_APPROVE_NOT_PERMITTED',
        message: 'Only a Principal, Super Principal (or Super Admin) may school-approve a reprint (C1, item 6)',
      });
    }
    const scope = this.scopePredicate(user);
    const idParam = scope.params.length + 1;
    const rr = await this.pool.query(
      `SELECT r.* ${ReprintService.BASE_FROM} WHERE r.id = $${idParam} AND ${scope.sql}`,
      [...scope.params, id],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'REPRINT_NOT_FOUND' });
    if (row.school_approved_at) {
      throw new BadRequestException({
        code: 'ALREADY_SCHOOL_APPROVED',
        message: 'This reprint is already school-approved (C1)',
      });
    }
    if (row.request_channel && row.request_channel !== 'app' && row.request_channel !== 'portal') {
      throw new BadRequestException({
        code: 'NOT_SCHOOL_ORIGIN',
        message: 'A vendor-origin reprint has no school-side approval step (C1)',
      });
    }
    const upd = await this.pool.query(
      `UPDATE reprint_requests
          SET school_approved_by = $1, school_approved_at = now()
        WHERE id = $2 RETURNING *`,
      [user.sub, id],
    );
    await this.audit(id, 'school.approve', user.sub, row.status, row.status, {
      note: dto.note ?? null,
    });
    return { data: this.projectRequest(upd.rows[0]) };
  }

  // ─────────────── C6=A cancel (requester-only, pre-release) ───────────────

  /**
   * POST /reprint/:id/cancel — C6=A. The REQUESTER (or Super Admin) cancels a
   * reprint while it is still pending|hold and BEFORE production release; records
   * cancelled_at/cancel_reason and moves it to the terminal `cancelled` state. A
   * reprint already approved/billed/rejected/cancelled cannot be cancelled.
   */
  async cancel(user: AuthedUser, id: string, dto: CancelReprintDto) {
    this.assertUuidId(id);
    const scope = this.scopePredicate(user);
    const idParam = scope.params.length + 1;
    const rr = await this.pool.query(
      `SELECT r.* ${ReprintService.BASE_FROM} WHERE r.id = $${idParam} AND ${scope.sql}`,
      [...scope.params, id],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'REPRINT_NOT_FOUND' });
    if (!this.isSuperAdmin(user) && row.requester_id !== user.sub) {
      throw new ForbiddenException({
        code: 'CANCEL_NOT_PERMITTED',
        message: 'Only the requester may cancel a reprint (C6)',
      });
    }
    if (row.status !== 'pending' && row.status !== 'hold') {
      throw new BadRequestException({
        code: 'NOT_CANCELLABLE',
        message: 'Only a pending or held reprint may be cancelled (C6)',
      });
    }
    const upd = await this.pool.query(
      `UPDATE reprint_requests
          SET status = 'cancelled', cancelled_at = now(), cancel_reason = $1
        WHERE id = $2 RETURNING *`,
      [dto.cancel_reason.trim(), id],
    );
    await this.audit(id, 'cancel', user.sub, row.status, 'cancelled', {
      cancel_reason: dto.cancel_reason.trim(),
    });
    return { data: this.projectRequest(upd.rows[0]) };
  }

  // ─────────────── C8=A release to production (linked reprint sub-batch) ───────────────

  /**
   * POST /reprint/:id/release-production — C8=A. A vendor-side approver or Super Admin
   * releases an APPROVED reprint (school-approved + vendor-resolved) into the existing
   * print pipeline as a LINKED REPRINT SUB-BATCH: a production_jobs row tagged with the
   * reprint id is created on the ORIGINAL print_order; reprint_requests.linked_order_id
   * → original order and linked_subbatch_id → that job; the reprint moves to
   * `in_production`. The print route is `routing_target` (vendor_self_print → the
   * assigned vendor's own print manager; admin_print → the Admin/Platform Print Manager).
   */
  async releaseProduction(user: AuthedUser, id: string) {
    this.assertUuidId(id);
    if (!this.isApprover(user)) {
      throw new ForbiddenException({
        code: 'RELEASE_NOT_PERMITTED',
        message: 'Only a vendor-side approver or Super Admin may release a reprint to production (C8=A)',
      });
    }
    const scope = this.scopePredicate(user);
    const r = await this.pool.query(
      `SELECT r.* ${ReprintService.BASE_FROM} WHERE r.id = $${scope.params.length + 1} AND ${scope.sql}`,
      [...scope.params, id],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'REPRINT_NOT_FOUND', message: 'Reprint not found' });
    if (row.status !== 'approved') {
      throw new BadRequestException({
        code: 'NOT_APPROVED',
        message: 'Only an approved reprint (school-approved + vendor-resolved) can be released to production (C8=A)',
      });
    }
    // Migration 0075: an app-originated request may have no originating print
    // order (the student's card was not in an order yet). Production needs a
    // real order to attach the linked sub-batch, so refuse honestly instead of
    // inserting a null print_order_id.
    if (!row.order_id) {
      throw new BadRequestException({
        code: 'REPRINT_ORDER_REQUIRED',
        message: 'This reprint has no originating print order — attach it to an order before releasing to production (C8=A)',
      });
    }
    const job = await this.pool.query(
      `INSERT INTO production_jobs (print_order_id, status, released_at, reprint_id)
       VALUES ($1, 'released', now(), $2) RETURNING id`,
      [row.order_id, id],
    );
    const jobId = job.rows[0].id;
    const upd = await this.pool.query(
      `UPDATE reprint_requests
          SET status = 'in_production', linked_order_id = $1, linked_subbatch_id = $2
        WHERE id = $3 RETURNING *`,
      [row.order_id, jobId, id],
    );
    await this.audit(id, 'production.release', user.sub, 'approved', 'in_production', {
      print_order_id: row.order_id,
      subbatch_id: jobId,
      routing_target: row.routing_target ?? null,
    });
    return {
      data: {
        reprint_id: id,
        subbatch_id: jobId,
        print_order_id: row.order_id,
        routing_target: row.routing_target ?? null,
        status: 'in_production',
      },
    };
  }

  // ─────────────── C9=B dedicated evidence storage ───────────────

  /**
   * POST /reprint/evidence — C9=B. Stores a reprint/correction evidence file in a
   * DEDICATED private store (never QC/photo reuse), under a random server name.
   * Returns only an opaque `evidence_ref` (the reprint_evidence id) that the
   * caller then attaches to a reprint (reprint_requests.evidence_ref) or a
   * correction (correction_requests.evidence_ref). The storage path/bytes are
   * NEVER returned to the client.
   */
  async storeEvidence(
    user: AuthedUser,
    file: { buffer: Buffer; mimetype: string; size: number; originalname: string },
    kind: 'reprint' | 'correction' = 'reprint',
  ) {
    if (!this.isClient(user) && !this.isVendor(user) && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({ code: 'EVIDENCE_NOT_PERMITTED', message: 'No evidence upload scope' });
    }
    if (!file?.buffer) {
      throw new BadRequestException({ code: 'EVIDENCE_FILE_REQUIRED', message: 'Attach a file to upload.' });
    }
    if (kind !== 'reprint' && kind !== 'correction') {
      throw new BadRequestException({ code: 'EVIDENCE_INVALID_KIND', message: 'kind must be reprint|correction' });
    }
    // Content-type sniffed from magic bytes, not just the declared MIME (KYC precedent §5.3).
    const sniffed = sniffEvidenceMime(file.buffer, file.mimetype);
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(sniffed)) {
      throw new BadRequestException({ code: 'EVIDENCE_INVALID_TYPE', message: 'Only JPG, PNG, WEBP or PDF evidence is accepted.' });
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException({ code: 'EVIDENCE_TOO_LARGE', message: 'Each evidence file must be 10 MB or smaller.' });
    }
    const storageKey = `${kind}/${crypto.randomBytes(20).toString('hex')}.${extForEvidence(sniffed)}`;
    const baseDir = process.env.REPRINT_EVIDENCE_DIR ?? path.resolve(process.cwd(), '../../uploads/reprint_evidence');
    const absPath = path.join(baseDir, storageKey);
    await fs.promises.mkdir(path.dirname(absPath), { recursive: true });
    await fs.promises.writeFile(absPath, file.buffer, { mode: 0o600 });
    const r = await this.pool.query(
      `INSERT INTO reprint_evidence (storage_key, mime, size, original_name, kind, uploaded_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, kind, size, mime`,
      [storageKey, sniffed, file.size, file.originalname ?? null, kind, user.sub],
    );
    return {
      data: {
        evidence_ref: r.rows[0].id,
        kind: r.rows[0].kind,
        size: Number(r.rows[0].size),
        mime: r.rows[0].mime,
      },
    };
  }

  // ───────────────── C38 resolve (liability + C57 price) ─────────────────

  /**
   * POST /reprint/:id/resolve — the APPROVER assigns the C38 charge responsibility
   * (from the cost table), the C57 unit price (from the applicable rate source) and
   * the billable flag, then records the approver + audits the decision.
   *
   *  • production defect / operational mistake → NOT charged to the school
   *    (billable=false, free replacement).
   *  • school_data_error / lost_damaged / changed_photo / duplicate → school, and
   *    billable ONLY once `charge_communicated` attests the school has been told
   *    the charge + reason (C57).
   *  • courier → EdumID or logistics (never the school), billable=false.
   *  • unclear / 'other' → responsibility 'held', status 'hold', charges NOT
   *    finalised (unit_price/total stay null) — C38 "hold for investigation".
   * Re-resolving an already-decided reprint is an ADJUSTMENT and is audited (C31).
   */
  async resolve(user: AuthedUser, id: string, dto: ResolveReprintDto) {
    this.assertUuidId(id);
    if (!this.isApprover(user)) {
      throw new ForbiddenException({
        code: 'RESOLVE_NOT_PERMITTED',
        message: 'Only a Super Admin or a vendor-side approver may resolve a reprint (C38/C57)',
      });
    }
    const scope = this.scopePredicate(user);
    const idParam = scope.params.length + 1;
    const rr = await this.pool.query(
      `SELECT r.*, c.id AS client_id, c.owner_vendor_id, c.servicing_vendor_id
         ${ReprintService.BASE_FROM}
        WHERE r.id = $${idParam} AND ${scope.sql}`,
      [...scope.params, id],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'REPRINT_NOT_FOUND' });
    if (row.status === 'cancelled') {
      throw new BadRequestException({
        code: 'CANCELLED',
        message: 'A cancelled reprint cannot be resolved',
      });
    }
    // C1=A two-stage: a school-origin reprint must be school-approved BEFORE the
    // vendor/Super-Admin resolve assigns C38 liability + C57 price. Vendor-origin
    // reprints (request_channel 'vendor' or pre-0033 NULL) have no school step.
    if ((row.request_channel === 'app' || row.request_channel === 'portal') && !row.school_approved_at) {
      throw new ForbiddenException({
        code: 'SCHOOL_APPROVAL_REQUIRED',
        message: 'A school-origin reprint must be school-approved before resolve (C1 two-stage)',
      });
    }
    if (row.status === 'billed') {
      throw new BadRequestException({
        code: 'ALREADY_BILLED',
        message: 'A billed reprint cannot be re-resolved',
      });
    }
    const reason = row.reason as ReprintReason;
    const fromStatus = row.status as string;
    const decision = dto.decision ?? 'approved';

    if (decision === 'rejected') {
      if (!dto.reject_reason?.trim()) {
        throw new BadRequestException({
          code: 'REJECT_REASON_REQUIRED',
          message: 'A rejection requires a reject_reason (C38 records the reason)',
        });
      }
      const upd = await this.pool.query(
        `UPDATE reprint_requests
            SET status = 'rejected', reject_reason = $1, approver_id = $2, approved_at = now()
          WHERE id = $3 RETURNING *`,
        [dto.reject_reason.trim(), user.sub, id],
      );
      await this.audit(id, 'reject', user.sub, fromStatus, 'rejected', {
        reject_reason: dto.reject_reason.trim(),
      });
      return { data: this.projectRequest(upd.rows[0]) };
    }

    // Quantity adjustment (C31) — defaults to the recorded quantity.
    const quantity = dto.quantity ?? row.quantity;
    const quantityChanged = dto.quantity !== undefined && dto.quantity !== row.quantity;

    // Responsibility: computed from reason; only the genuine C38 courier tie may be
    // overridden (courier_* → 'edumid' | 'logistics'), never onto the school.
    let responsibility = this.responsibilityForReason(reason);
    const override = dto.charge_responsibility;
    if (override && override !== responsibility) {
      const isCourier = reason === 'courier_damage' || reason === 'courier_loss';
      const allowed = isCourier && (override === 'edumid' || override === 'logistics');
      if (!allowed) {
        throw new BadRequestException({
          code: 'RESPONSIBILITY_NOT_PERMITTED',
          message: 'C38 fixes the responsible party for this reason (C38 cost table)',
        });
      }
      responsibility = override;
    }
    // An explicit hold, or an unclear responsibility, is held for investigation and
    // charges are NOT finalised (C38).
    if (decision === 'hold') responsibility = 'held';

    let unitPrice: number | null = null;
    let totalCharge: number | null = null;
    let rateSource: RateSource | null = null;
    let status: string;
    let billable = false;
    let routingTarget: string | null = null;

    if (responsibility === 'held') {
      // C38: hold for investigation, DO NOT finalise charges.
      status = 'hold';
    } else {
      const rate = await this.resolveRate(row.owner_vendor_id);
      if (rate) {
        unitPrice = rate.unit_price;
        rateSource = rate.rate_source;
        totalCharge = Math.round(unitPrice * quantity * 100) / 100;
      } else if (responsibility === 'school') {
        // C57: the school must be told the CHARGE; without a configured rate we
        // cannot compute one, so a school-responsible reprint cannot be resolved.
        throw new BadRequestException({
          code: 'NO_REPRINT_RATE',
          message: 'No active reprint rate configured to compute the school charge (C57)',
        });
      }
      status = 'approved';
      // C57: billable ONLY for a school responsibility AND only once the school has
      // been told the charge + reason. Verified defects/operational mistakes are not
      // charged to the school (billable=false).
      billable = responsibility === 'school' && dto.charge_communicated === true;
      // Owner routing ruling (2026-12-04): the assigned producing vendor decides the
      // print route — Type-1 manufacturer (own hardware) → its OWN print manager;
      // Type-2 service provider (no hardware) → the ADMIN/Platform Print Manager.
      const vend = await this.pool.query(
        `SELECT can_print_self FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
        [row.owner_vendor_id],
      );
      routingTarget = vend.rows[0]?.can_print_self ? 'vendor_self_print' : 'admin_print';
    }

    const upd = await this.pool.query(
      `UPDATE reprint_requests
          SET charge_responsibility = $1,
              rate_source = $2,
              unit_price = $3,
              total_charge = $4,
              billable = $5,
              quantity = $6,
              approver_id = $7,
              status = $8,
              approved_at = CASE WHEN $9 THEN now() ELSE approved_at END,
              routing_target = $10
        WHERE id = $11 RETURNING *`,
      [
        responsibility,          // $1
        rateSource,              // $2
        unitPrice,               // $3
        totalCharge,             // $4
        billable,                // $5
        quantity,                // $6
        user.sub,                // $7
        status,                  // $8
        status === 'approved',   // $9 (boolean — avoids the $8 type-deduction conflict)
        routingTarget,           // $10
        id,                      // $11
      ],
    );

    // C57/C31: approvals AND adjustments are audited. Re-resolving a decided reprint
    // is an adjustment capturing the prior → new liability/price/quantity.
    const isAdjustment = fromStatus !== 'pending';
    await this.audit(id, isAdjustment ? 'adjustment' : 'approve', user.sub, fromStatus, status, {
      reason,
      responsibility,
      previous_responsibility: row.charge_responsibility ?? null,
      quantity,
      previous_quantity: row.quantity,
      quantity_changed: quantityChanged,
      rate_source: rateSource,
      unit_price: unitPrice,
      total_charge: totalCharge,
      billable,
      routing_target: routingTarget,
      charge_communicated: dto.charge_communicated === true,
    });

    return {
      data: this.projectRequest(upd.rows[0]),
      // C57: the school must be told the charge + reason before confirming a billable reprint.
      message:
        responsibility === 'school' && !billable
          ? 'School-responsible reprint resolved but NOT yet billable — tell the school the charge + reason (C57), then bill after they confirm.'
          : undefined,
    };
  }

  // ───────────────────── C57 bill (school confirmed) ─────────────────────

  /**
   * POST /reprint/:id/bill — mark a reprint BILLED only AFTER the school has
   * confirmed the charge + reason (C57). Requires the reprint to already be
   * billable (i.e. a school responsibility resolved WITH the charge communicated);
   * free replacements and held reprints are never billed to the school.
   *
   * D1 §20.1 (cost): the reprint cost is paid by the SCHOOL, so billing also
   * raises a client INVOICE for the reprint's own computed total_charge (no
   * invented price) under the EXISTING invoice rules. That invoice is what makes
   * the charge visible to the Accountant (GET /client/invoices, client-scoped)
   * and vendor finance (GET /clients/:id/invoices + reconciliation). A non-billable
   * reprint raises no invoice — nothing is charged to the school (C38).
   */
  async bill(user: AuthedUser, id: string, dto: BillReprintDto) {
    this.assertUuidId(id);
    if (!this.isApprover(user)) {
      throw new ForbiddenException({
        code: 'BILL_NOT_PERMITTED',
        message: 'Only a Super Admin or a vendor-side approver may bill a reprint (C57)',
      });
    }
    if (dto.school_confirmed !== true) {
      throw new BadRequestException({
        code: 'SCHOOL_CONFIRMATION_REQUIRED',
        message: 'The school must confirm the charge + reason before billing (C57)',
      });
    }
    const scope = this.scopePredicate(user);
    const idParam = scope.params.length + 1;
    const rr = await this.pool.query(
      `SELECT r.*, c.id AS client_id ${ReprintService.BASE_FROM} WHERE r.id = $${idParam} AND ${scope.sql}`,
      [...scope.params, id],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'REPRINT_NOT_FOUND' });
    if (row.status === 'billed') {
      throw new BadRequestException({ code: 'ALREADY_BILLED', message: 'Reprint already billed' });
    }
    if (!row.billable) {
      // Not billable = a free replacement (defect/operational mistake) or a held
      // reprint whose charges are not finalised — nothing to bill the school (C38/C57).
      throw new BadRequestException({
        code: 'NOT_BILLABLE',
        message:
          'This reprint is not chargeable to the school (free replacement or held); the school must first be told the charge + reason (C57)',
      });
    }
    const upd = await this.pool.query(
      `UPDATE reprint_requests
          SET status = 'billed', billed_at = now(), approver_id = COALESCE(approver_id, $1)
        WHERE id = $2 RETURNING *`,
      [user.sub, id],
    );
    // D1 §20.1: expose the school reprint charge as a client invoice so the
    // Accountant + vendor finance see it. Uses the reprint's OWN total_charge.
    const invoiceNo = await this.createSchoolChargeInvoice(row);
    await this.audit(id, 'bill', user.sub, row.status, 'billed', {
      total_charge: row.total_charge === null ? null : Number(row.total_charge),
      school_confirmed: true,
      invoice_no: invoiceNo,
    });
    return { data: this.projectRequest(upd.rows[0]) };
  }

  /**
   * D1 §20.1 cost — raise the client INVOICE for a school-billable reprint so the
   * charge is EXPOSED to the Accountant (GET /client/invoices) and vendor finance
   * (GET /clients/:id/invoices, reconciliation). The amount is the reprint's own
   * computed total_charge (never an invented price); kind='reprint' marks it as a
   * reprint charge; status='issued' so it surfaces under the existing invoice
   * rules. Returns the system invoice_no, or null when there is nothing chargeable
   * (no school / no positive total) — never a fabricated charge.
   */
  private async createSchoolChargeInvoice(row: any): Promise<string | null> {
    const amount = row.total_charge === null || row.total_charge === undefined ? 0 : Number(row.total_charge);
    if (!row.client_id || !Number.isFinite(amount) || amount <= 0) return null;
    const seq = await this.pool.query(`SELECT nextval('invoice_no_seq') AS n`);
    if (!seq.rows[0]) return null; // no invoice sequence → do not fabricate a charge
    const invoiceNo = `INV${seq.rows[0].n}`;
    await this.pool.query(
      `INSERT INTO invoices (project_id, client_id, invoice_no, kind, status, amount, issued_at)
       VALUES ($1,$2,$3,'reprint','issued',$4,now())`,
      [row.project_id ?? null, row.client_id, invoiceNo, amount],
    );
    return invoiceNo;
  }

  // ───────────────────────── C38 listing + report ─────────────────────────

  /** GET /reprint — scoped list (school own; vendor own + view-only subs; SA all). */
  async list(user: AuthedUser, query: ListReprintsQuery) {
    this.assertCanReadLedger(user);
    const scope = this.scopePredicate(user);
    const params: unknown[] = [...scope.params];
    const filters: string[] = [];
    if (query.status) {
      params.push(query.status);
      filters.push(`r.status = $${params.length}`);
    }
    if (query.order_id) {
      params.push(query.order_id);
      filters.push(`r.order_id = $${params.length}`);
    }
    if (query.project_id) {
      params.push(query.project_id);
      filters.push(`r.project_id = $${params.length}`);
    }
    if (query.responsibility) {
      params.push(query.responsibility);
      filters.push(`r.charge_responsibility = $${params.length}`);
    }
    const where = [scope.sql, ...filters].join(' AND ');
    const r = await this.pool.query(
      `SELECT r.*, s.full_name AS student_name ${ReprintService.BASE_FROM} WHERE ${where}
        ORDER BY r.created_at DESC`,
      params,
    );
    return { data: r.rows.map((row) => this.projectRequest(row)) };
  }

  /**
   * GET /reprint/report — C38 report, scoped to the caller. CUSTOMER BILLING
   * (billable, charged to the school) is tracked SEPARATELY from INTERNAL COST
   * LIABILITY (non-billable, borne by EdumID/vendor/subvendor/logistics), and FREE
   * replacements are included explicitly. Held reprints (charges not finalised) are
   * reported on their own.
   */
  async report(user: AuthedUser, query: { date_from?: string; date_to?: string }) {
    this.assertCanReadLedger(user);
    const scope = this.scopePredicate(user);
    const params: unknown[] = [...scope.params];
    const dateFilter = (col: string) => {
      const parts: string[] = [];
      if (query.date_from) {
        params.push(query.date_from);
        parts.push(`${col} >= $${params.length}::date`);
      }
      if (query.date_to) {
        params.push(query.date_to);
        parts.push(`${col} <= $${params.length}::date`);
      }
      return parts.length ? ` AND ${parts.join(' AND ')}` : '';
    };
    const where = scope.sql;

    const totals = await this.pool.query(
      `SELECT
         COUNT(*)::int AS total_reprints,
         COALESCE(SUM(r.quantity),0)::int AS total_quantity,
         COUNT(*) FILTER (WHERE r.billable)::int AS billable_count,
         COALESCE(SUM(r.total_charge) FILTER (WHERE r.billable),0) AS customer_billing_total,
         COUNT(*) FILTER (WHERE NOT r.billable AND r.charge_responsibility <> 'held')::int
           AS free_replacement_count,
         COALESCE(SUM(r.quantity) FILTER (WHERE NOT r.billable AND r.charge_responsibility <> 'held'),0)::int
           AS free_replacement_quantity,
         COALESCE(SUM(r.total_charge) FILTER (WHERE NOT r.billable AND r.charge_responsibility <> 'held'),0)
           AS internal_cost_liability_total,
         COUNT(*) FILTER (WHERE r.charge_responsibility = 'held')::int AS held_count,
         COALESCE(SUM(r.quantity) FILTER (WHERE r.charge_responsibility = 'held'),0)::int AS held_quantity,
         -- VENDOR REPRINT payment bucket (non-paid, vendor/subvendor fault → vendor's free-replacement liability)
         COUNT(*) FILTER (WHERE r.charge_responsibility IN ('vendor','subvendor') AND NOT r.billable)::int
           AS vendor_reprint_count,
         COALESCE(SUM(r.quantity) FILTER (WHERE r.charge_responsibility IN ('vendor','subvendor') AND NOT r.billable),0)::int
           AS vendor_reprint_quantity,
         COALESCE(SUM(r.total_charge) FILTER (WHERE r.charge_responsibility IN ('vendor','subvendor') AND NOT r.billable),0)
           AS vendor_reprint_internal_cost,
         -- LOST-REPRINT sub-project group (paid, school-billable lost_damaged aggregated)
         COUNT(*) FILTER (WHERE r.reason = 'lost_damaged' AND r.billable)::int AS lost_sub_project_count,
         COALESCE(SUM(r.quantity) FILTER (WHERE r.reason = 'lost_damaged' AND r.billable),0)::int
           AS lost_sub_project_quantity,
         COALESCE(SUM(r.total_charge) FILTER (WHERE r.reason = 'lost_damaged' AND r.billable),0)
           AS lost_sub_project_total
        ${ReprintService.BASE_FROM}
        WHERE ${where}${dateFilter('r.created_at')}`,
      params,
    );
    const t = totals.rows[0] ?? {};

    const byResponsibility = await this.pool.query(
      `SELECT r.charge_responsibility,
              COUNT(*)::int AS count,
              COALESCE(SUM(r.quantity),0)::int AS quantity,
              COALESCE(SUM(r.total_charge),0) AS total_charge,
              BOOL_OR(r.billable) AS billable
         ${ReprintService.BASE_FROM}
        WHERE ${where}${dateFilter('r.created_at')}
        GROUP BY r.charge_responsibility
        ORDER BY r.charge_responsibility NULLS LAST`,
      params,
    );

    const scopeName = this.isSuperAdmin(user) ? 'platform' : this.isVendorSide(user) ? 'vendor' : 'client';
    return {
      data: {
        scope: scopeName,
        // C38: CUSTOMER BILLING (charged to the school) — separate ledger.
        customer_billing: {
          billable_count: Number(t.billable_count ?? 0),
          total: Number(t.customer_billing_total ?? 0),
        },
        // C38: FREE replacements (defects + operational mistakes) — included in reports.
        free_replacements: {
          count: Number(t.free_replacement_count ?? 0),
          quantity: Number(t.free_replacement_quantity ?? 0),
        },
        // C38: INTERNAL COST LIABILITY (not charged to the school) — separate ledger.
        internal_cost_liability: {
          count: Number(t.free_replacement_count ?? 0),
          quantity: Number(t.free_replacement_quantity ?? 0),
          total: Number(t.internal_cost_liability_total ?? 0),
        },
        // C38: held for investigation — charges NOT finalised.
        held: {
          count: Number(t.held_count ?? 0),
          quantity: Number(t.held_quantity ?? 0),
        },
        // VENDOR REPRINT payment bucket — non-paid reprints where the vendor/subvendor is at fault
        // (production_defect / vendor_mistake / subvendor_mistake). Listed SEPARATELY in payment,
        // because these are the vendor's free-replacement liability, not school billing.
        vendor_reprints: {
          count: Number(t.vendor_reprint_count ?? 0),
          quantity: Number(t.vendor_reprint_quantity ?? 0),
          internal_cost_liability: Number(t.vendor_reprint_internal_cost ?? 0),
        },
        // LOST-REPRINT sub-project group — ALL paid (school-billable) lost_damaged reprints
        // aggregated together into the lost reprint sub-project (C8 sub-batch grouping).
        lost_sub_project: {
          count: Number(t.lost_sub_project_count ?? 0),
          quantity: Number(t.lost_sub_project_quantity ?? 0),
          customer_billing_total: Number(t.lost_sub_project_total ?? 0),
        },
        totals: {
          reprints: Number(t.total_reprints ?? 0),
          quantity: Number(t.total_quantity ?? 0),
        },
        by_responsibility: byResponsibility.rows.map((r) => ({
          charge_responsibility: r.charge_responsibility,
          count: Number(r.count ?? 0),
          quantity: Number(r.quantity ?? 0),
          total_charge: Number(r.total_charge ?? 0),
          billable: !!r.billable,
        })),
      },
    };
  }

  // ───────────────────────── projections ─────────────────────────

  private projectRate(row: any) {
    return {
      id: row.id,
      scope: row.scope,
      vendor_id: row.vendor_id ?? null,
      unit_price: Number(row.unit_price),
      max_price: row.max_price === null || row.max_price === undefined ? null : Number(row.max_price),
      set_by: row.set_by ?? null,
      active: row.active,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  private projectRequest(row: any) {
    return {
      id: row.id,
      order_id: row.order_id,
      project_id: row.project_id ?? null,
      original_student_id: row.original_student_id,
      reason: row.reason,
      quantity: row.quantity,
      charge_responsibility: row.charge_responsibility ?? null,
      rate_source: row.rate_source ?? null,
      unit_price: row.unit_price === null || row.unit_price === undefined ? null : Number(row.unit_price),
      total_charge: row.total_charge === null || row.total_charge === undefined ? null : Number(row.total_charge),
      billable: !!row.billable,
      requester_id: row.requester_id ?? null,
      approver_id: row.approver_id ?? null,
      status: row.status,
      student_name: row.student_name ?? null,
      reject_reason: row.reject_reason ?? null,
      created_at: row.created_at,
      approved_at: row.approved_at ?? null,
      billed_at: row.billed_at ?? null,
      // Phase-1 school-side additions (C1/C2/C6/C8/C9)
      request_channel: row.request_channel ?? null,
      sub_reason: row.sub_reason ?? null,
      evidence_ref: row.evidence_ref ?? null,
      school_approved_by: row.school_approved_by ?? null,
      school_approved_at: row.school_approved_at ?? null,
      cancelled_at: row.cancelled_at ?? null,
      cancel_reason: row.cancel_reason ?? null,
      linked_order_id: row.linked_order_id ?? null,
      linked_subbatch_id: row.linked_subbatch_id ?? null,
      correction_id: row.correction_id ?? null,
      routing_target: row.routing_target ?? null,
    };
  }
}

// ─── C9=B evidence MIME sniffing (magic bytes authoritative, KYC precedent §5.3) ───

function sniffEvidenceMime(buf: Buffer, declared: string): string {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length >= 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (buf.length >= 5 && buf.slice(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  // If the magic bytes don't match a known type we do NOT trust the declared MIME.
  return 'application/octet-stream';
}

function extForEvidence(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'application/pdf') return 'pdf';
  return 'bin';
}