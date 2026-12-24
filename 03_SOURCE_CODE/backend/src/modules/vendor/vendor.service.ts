import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Vendor-scoped READ endpoints (GET only) that back the vendor mobile screens.
 * Directive §12.3/§16.3 — vendor first. These replace three "sample data"
 * banners on the vendor app with the caller's REAL data, scoped to the
 * verified token's `vendor` claim.
 *
 * TENANCY: app-layer scoping is PRIMARY (C59/C-1). Every query joins
 * clients.owner_vendor_id OR servicing_vendor_id (C53) to the caller's vendor,
 * so a vendor can never read another tenant's rows even if it guesses IDs.
 * The global ScopeGuard (@RequireScope('vendor')) sets RLS GUCs on its own
 * connection; these service queries use DB_POOL, so the GUCs do NOT apply here
 * and the app-layer filter plus assertVendorSide (D-93) are the only lines.
 *
 * NOTE ON SCOPE: these routes use @RequireScope('vendor') — NOT 'client' —
 * mirroring the EXISTING vendor endpoints (clients.controller.ts, students.controller.ts).
 * Vendor tokens carry `client: null` (see commission.controller.ts), so
 * @RequireScope('client') would 403 every vendor call and make these useless.
 *
 * HONESTY: a field the schema does not have is returned as an explicit `null`
 * with a `meta.reason` explaining the gap — never fabricated. No matching row
 * → `{ data: null, meta: { reason } }`, not invented rows.
 */
@Injectable()
export class VendorService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** A vendor sees clients it owns OR services (C53 visibility, not ownership). */
  private scopedClientFilter(user: AuthedUser): { sql: string; values: unknown[] } {
    return {
      sql: `client_id IN (SELECT id FROM clients WHERE owner_vendor_id = $1 OR servicing_vendor_id = $1)`,
      values: [user.vendor ?? '00000000-0000-0000-0000-000000000000'],
    };
  }

  /**
   * D-93: a CLIENT claim means the caller is school-side, not vendor-side.
   * `ScopeGuard` resolves the `vendor` claim from `users.owner_vendor_id`, and
   * D-021-provisioned STUDENT logins (and every signup-approved principal)
   * carry the school's owner_vendor_id AS that claim — so a real student token
   * satisfies `@RequireScope('vendor')`, and these reads then scope to the
   * SCHOOL's vendor (its own school), which is a school-wide read: another
   * child's admission_no / full_name / photo state, the school's project, its
   * print-order ledger. The caller matrix is vendor-app-only
   * (`mobile/lib/vendor/vendor_screens.dart`), so the discriminator is the
   * CLIENT claim (D-91's own): client-carrying caller → 403 before any query
   * (403 outranks the 404 id guard → no id/existence oracle). A vendor-side
   * caller (vendor_staff / vendor_admin, `client: null`) keeps the tenant
   * scoping the queries already apply. Thrown as the FIRST statement of every
   * SCHOOL-WIDE read; `profile` (own users row) stays scope-only.
   */
  private assertVendorSide(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    // Client claim first: a school-side caller is refused regardless of whether
    // it happens to carry the vendor claim (D-021 shape) or not. An `admin`
    // carrying a client claim is school-side too — only `super_admin` is
    // platform-wide (mirrors D-91's IMPORT_ROLES).
    if (user?.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'This read is vendor-side only (the vendor console); school accounts use their own school endpoints',
      });
    }
  }

  /**
   * GET /vendor/profile — the signed-in vendor staff member's own profile plus
   * their vendor organisation. Real fields: user identity (full_name/email/phone/
   * status) and the vendor org (code/name/kind/status). Fields the schema does
   * not store (personal-info detail, emergency contact, principal's signature,
   * a single "school") are returned as explicit nulls with a meta.reason.
   */
  async profile(user: AuthedUser) {
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const sql = `SELECT u.id AS user_id, u.full_name, u.email, u.phone,
                        u.status AS account_status,
                        v.id AS vendor_id, v.vendor_code, v.name AS vendor_name,
                        v.kind AS vendor_kind, v.status AS vendor_status
                 FROM users u
                 JOIN vendors v ON v.id = u.owner_vendor_id AND v.deleted_at IS NULL
                 WHERE u.id = $1 AND u.owner_vendor_id = $2 AND u.deleted_at IS NULL`;
    const res = await this.pool.query(sql, [user.sub, user.vendor]);
    const row = res.rows[0];
    if (!row) return { data: null, meta: { reason: 'vendor_profile_not_found' } };
    return {
      data: {
        user: {
          id: row.user_id,
          full_name: row.full_name ?? null,
          email: row.email ?? null,
          phone: row.phone ?? null,
          status: row.account_status ?? null,
        },
        vendor: {
          id: row.vendor_id,
          code: row.vendor_code ?? null,
          name: row.vendor_name ?? null,
          kind: row.vendor_kind ?? null,
          status: row.vendor_status ?? null,
        },
        school: null,
        personal_info: null,
        emergency_contact: null,
        signature: null,
      },
      meta: {
        reason:
          'Only identity + vendor-org fields exist in the schema. personal_info, ' +
          'emergency_contact, signature and a single school are not stored for a ' +
          'vendor (org-scoped, not client-scoped) — returned as null, not invented.',
      },
    };
  }

  /**
   * GET /vendor/clients/:clientId/project — the vendor's REAL project/session/
   * progress metadata for ONE assigned client. Real: project name/status/
   * product_kind/created_at/updated_at, roster counts and collection progress
   * (students with a captured photo). Not in schema (academic session, address,
   * contact person/mobile, assigned date, deadline) → explicit nulls + meta.reason.
   * A foreign clientId yields 404 (never another tenant's project).
   */
  async clientProject(user: AuthedUser, clientId: string) {
    this.assertVendorSide(user); // D-93: before the id guard, so 403 outranks 404
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientId)) {
      throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' }); // D-60: uuid column, no query on garbage
    }
    if (!(await this.assertClientAccess(user, clientId))) {
      throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    }
    const scope = this.scopedClientFilter(user);
    const projRes = await this.pool.query(
      `SELECT p.id, p.name, p.status, p.product_kind, p.created_at, p.updated_at
       FROM projects p
       JOIN clients c ON c.id = p.client_id
       WHERE p.client_id = $1 AND p.deleted_at IS NULL
         AND (c.owner_vendor_id = $2 OR c.servicing_vendor_id = $2)
       ORDER BY p.created_at DESC
       LIMIT 1`,
      [clientId, scope.values[0]],
    );
    const project = projRes.rows[0];
    if (!project) return { data: null, meta: { reason: 'no_project_for_client' } };

    const counts = await this.pool.query(
      `SELECT COUNT(*)::int AS assigned,
              COUNT(*) FILTER (WHERE photo_asset_id IS NOT NULL)::int AS photos_captured,
              COUNT(*) FILTER (WHERE status = 'active')::int AS status_active,
              COUNT(*) FILTER (WHERE status = 'graduated')::int AS status_graduated,
              COUNT(*) FILTER (WHERE status = 'left')::int AS status_left
       FROM students s
       WHERE s.client_id = $1 AND s.deleted_at IS NULL`,
      [clientId],
    );
    const c = counts.rows[0] ?? { assigned: 0, photos_captured: 0, status_active: 0, status_graduated: 0, status_left: 0 };
    const assigned = Number(c.assigned) || 0;
    const photos = Number(c.photos_captured) || 0;
    const progressPct = assigned > 0 ? Math.round((photos / assigned) * 100) : null;

    return {
      data: {
        project: {
          id: project.id,
          name: project.name ?? null,
          status: project.status ?? null,
          product_kind: project.product_kind ?? null,
          created_at: project.created_at ?? null,
          updated_at: project.updated_at ?? null,
        },
        counts: {
          assigned,
          photos_captured: photos,
          progress_pct: progressPct,
          status_active: Number(c.status_active) || 0,
          status_graduated: Number(c.status_graduated) || 0,
          status_left: Number(c.status_left) || 0,
        },
        session: null,
        address: null,
        contact_person: null,
        contact_mobile: null,
        assigned_date: null,
        deadline: null,
      },
      meta: {
        reason:
          'project.name/status/product_kind/created_at/updated_at, roster counts and ' +
          'photo-based collection progress are REAL. session, address, contact_person, ' +
          'contact_mobile, assigned_date and deadline are not columns on clients/projects ' +
          '— returned as null, not invented.',
      },
    };
  }

  /**
   * GET /vendor/students/:studentId/collection-workflow — the vendor's REAL
   * collection-workflow state for ONE student. Real: student status, verified_at,
   * photo presence, and the linked print order state (print_orders via the
   * student's project). Not in schema (per-step Data/Submission/Sync status,
   * data-completion %, collected_by) → explicit nulls + meta.reason.
   * A foreign studentId yields 404 (never another tenant's student).
   */
  async studentCollectionWorkflow(user: AuthedUser, studentId: string) {
    this.assertVendorSide(user); // D-93: before the id guard, so 403 outranks 404
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(studentId)) {
      throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' }); // D-60: uuid column, no query on garbage
    }
    const scope = this.scopedClientFilter(user);
    // D-93: the scope filter carries the student id as `$2` and the vendor as
    // `$1`. The previous form passed `$1`/`$2` in the wrong ORDER and its SQL
    // referenced only `$1` while the call supplied two params, so pg refused
    // every call with "bind message supplies 2 parameters, but prepared
    // statement requires 1" → HTTP 500 for the vendor app's own screen.
    const stuRes = await this.pool.query(
      `SELECT s.id, s.client_id, s.admission_no, s.full_name, s.status,
              s.verified_at, s.updated_at,
              (s.photo_asset_id IS NOT NULL) AS photo_captured
       FROM students s
       WHERE s.id = $1 AND s.deleted_at IS NULL AND ${scope.sql.replace('client_id', 's.client_id').replaceAll('$1', '$2')}`,
      [studentId, scope.values[0]],
    );
    const student = stuRes.rows[0];
    if (!student) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    const orderRes = await this.pool.query(
      `SELECT po.id, po.order_no, po.status, po.confirmed_at, po.released_at
       FROM print_orders po
       JOIN projects p ON p.id = po.project_id
       WHERE p.client_id = $1 AND p.deleted_at IS NULL
       ORDER BY po.created_at DESC
       LIMIT 1`,
      [student.client_id],
    );
    const po = orderRes.rows[0];

    return {
      data: {
        student: {
          id: student.id,
          admission_no: student.admission_no ?? null,
          full_name: student.full_name ?? null,
          status: student.status ?? null,
          verified_at: student.verified_at ?? null,
          photo_captured: !!student.photo_captured,
          updated_at: student.updated_at ?? null,
        },
        print_order: po
          ? {
              id: po.id,
              order_no: po.order_no ?? null,
              status: po.status ?? null,
              confirmed_at: po.confirmed_at ?? null,
              released_at: po.released_at ?? null,
            }
          : null,
        identity_recorded: true,
        data_status: null,
        submission_status: null,
        sync_status: null,
        data_completion_pct: null,
        collected_by: null,
      },
      meta: {
        reason:
          'Real: student status, verified_at, photo presence, linked print-order state ' +
          'and identity_recorded (row exists). Per-step Data/Submission/Sync status, ' +
          'data_completion_pct and collected_by are not stored in the schema — null, not invented.',
      },
    };
  }

  /**
   * GET /vendor/social-cards — the vendor's recognition cards + share/reach
   * metrics (owner decision §16.4.3 in-scope). HONEST-EMPTY: no social_cards /
   * recognition table exists in the schema (verified — parent/student/teacher
   * social-cards are honest-empty for the same reason, `no-social-cards-table`),
   * so this answers `{data:null, meta:{available:false, reason}}` — never a
   * fabricated card. Share/reach is a C28 privacy-gated design stub (name +
   * role + achievement only); no table means nothing is invented. Mirrors the
   * sibling role endpoints exactly.
   */
  async socialCards(user: AuthedUser) {
    this.assertVendorSide(user); // D-93
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    return {
      data: null,
      meta: {
        available: false,
        reason:
          'no-social-cards-table',
      },
    };
  }

  /**
   * GET /vendor/print-jobs — the vendor's REAL print production orders
   * (owner decision §16.4.3 in-scope). Order-level rows from print_orders,
   * scoped to the caller's vendor (owner OR servicing — C53 visibility, the
   * same tenant filter the other vendor reads use). The prototype's per-student
   * print-job identity (name/admission/class) is NOT a column on print_orders
   * — the production model is order/job level, so per-student identity is
   * returned as null and the screen renders the honest marker `—` (C28), never
   * an invented row. No matching row → `{data:null, meta:{reason}}`, not [].
   * A caller with no vendor claim gets 403 at the ScopeGuard; a caller that
   * HAS the claim but also carries a client claim is school-side and gets 403
   * from assertVendorSide (D-93).
   */
  async printJobs(user: AuthedUser) {
    this.assertVendorSide(user); // D-93: the school's print-order ledger is vendor-side only
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT po.id AS order_id, po.order_no, po.quote_id, po.version, po.status,
              po.confirmed_at, po.released_at, po.created_at,
              p.id AS project_id, p.name AS project_name, p.product_kind,
              c.id AS client_id, c.name AS client_name,
              (SELECT COUNT(*)::int FROM production_jobs pj
                WHERE pj.print_order_id = po.id) AS job_count
       FROM print_orders po
       JOIN projects p ON p.id = po.project_id
       JOIN clients c ON c.id = p.client_id
       WHERE p.deleted_at IS NULL
         AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
       ORDER BY po.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_print_jobs' } };
    return {
      data: res.rows.map((r) => ({
        order_id: r.order_id,
        order_no: r.order_no ?? null,
        quote_id: r.quote_id ?? null,
        version: r.version ?? null,
        status: r.status ?? null,
        project_id: r.project_id ?? null,
        project_name: r.project_name ?? null,
        product_kind: r.product_kind ?? null,
        client_id: r.client_id ?? null,
        client_name: r.client_name ?? null,
        confirmed_at: r.confirmed_at ?? null,
        released_at: r.released_at ?? null,
        created_at: r.created_at ?? null,
        job_count: Number(r.job_count) || 0,
      })),
      meta: {
        reason:
          'Real: order identity, status, project/client, confirmed/released dates and ' +
          'production-job count from print_orders, scoped to your vendor (owner OR ' +
          'servicing). Per-student identity (name/admission/class) is not a column on ' +
          'print_orders — returned as null, not invented.',
      },
    };
  }

  /**
   * GET /vendor/production-jobs — JOB-level read of the vendor's production
   * floor (vendor prototype screen 17 "Production floor": queued for print →
   * printing → QC → finishing → ready for dispatch, one row per production job).
   *
   * COLUMNS THAT REALLY EXIST on `production_jobs` (migration
   * 0004_orders_production.sql:47-54 + 0037_reprint_release.sql:18): id,
   * print_order_id, status, released_at, created_at, updated_at, reprint_id.
   * There is NO started_at, NO operator, NO qc_approved, NO cards_total and NO
   * cards_done on the job row — so those are either derived from a real
   * neighbouring table (named below) or returned as explicit null:
   *   - operator_id / operator_name ← the LATEST production_stage_events row of
   *     that job carrying a non-null operator_id (0004:60) + users.full_name.
   *   - started_at ← the EARLIEST stage event of that job with status='started'.
   *   - qc_failures ← SUM(qc_records.failed_qty) for that job (0004:67-75); 0
   *     when the job has no QC record, never a guessed number.
   *   - cards_total ← quote_items.qty of the order's quote ONLY when that quote
   *     has exactly ONE line item; a mixed-product quote is ambiguous, so null.
   *   - cards_done / qc_approved → null (no source anywhere in the schema).
   * Never another tenant's jobs: same client scoping as printJobs() (C53).
   */
  async productionJobs(user: AuthedUser) {
    this.assertVendorSide(user); // D-93: vendor-side only, same gate as printJobs()
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT pj.id AS job_id, pj.print_order_id, pj.status, pj.released_at,
              pj.created_at, pj.reprint_id,
              po.order_no, po.quote_id,
              p.id AS project_id, p.name AS project_name,
              c.id AS client_id, c.name AS client_name,
              se.operator_id, se.operator_name, se.started_at,
              qc.qc_failures, qi.cards_total
       FROM production_jobs pj
       JOIN print_orders po ON po.id = pj.print_order_id
       JOIN projects p ON p.id = po.project_id
       JOIN clients c ON c.id = p.client_id
       LEFT JOIN LATERAL (
         SELECT e.operator_id, u.full_name AS operator_name,
                (SELECT MIN(e2.created_at) FROM production_stage_events e2
                  WHERE e2.job_id = pj.id AND e2.status = 'started') AS started_at
         FROM production_stage_events e
         LEFT JOIN users u ON u.id = e.operator_id
         WHERE e.job_id = pj.id AND e.operator_id IS NOT NULL
         ORDER BY e.created_at DESC
         LIMIT 1
       ) se ON TRUE
       LEFT JOIN LATERAL (
         SELECT COALESCE(SUM(qr.failed_qty), 0)::int AS qc_failures
         FROM qc_records qr
         WHERE qr.job_id = pj.id
       ) qc ON TRUE
       LEFT JOIN LATERAL (
         SELECT CASE WHEN COUNT(*) = 1 THEN MAX(qit.qty)::int ELSE NULL END AS cards_total
         FROM quote_items qit
         WHERE qit.quote_id = po.quote_id
       ) qi ON TRUE
       WHERE p.deleted_at IS NULL
         AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
       ORDER BY pj.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_production_jobs' } };
    return {
      data: res.rows.map((r) => ({
        job_id: r.job_id,
        print_order_id: r.print_order_id ?? null,
        order_no: r.order_no ?? null,
        status: r.status ?? null,
        project_id: r.project_id ?? null,
        project_name: r.project_name ?? null,
        client_id: r.client_id ?? null,
        client_name: r.client_name ?? null,
        released_at: r.released_at ?? null,
        started_at: r.started_at ?? null,
        qc_approved: null, // no qc_approved column on production_jobs
        operator_id: r.operator_id ?? null,
        operator_name: r.operator_name ?? null,
        cards_total: r.cards_total ?? null,
        cards_done: null, // no cards_done column anywhere in the schema
        qc_failures: r.qc_failures ?? null,
        // real columns the prototype row does not print, kept for the stage
        // grouping (reprint_id marks a reprint job, created_at orders the queue)
        quote_id: r.quote_id ?? null,
        reprint_id: r.reprint_id ?? null,
        created_at: r.created_at ?? null,
      })),
      meta: {
        reason:
          'Real: job identity, status, released_at, print order no, project/client from ' +
          'production_jobs + print_orders, scoped to your vendor (owner OR servicing). ' +
          'Derived from real rows: operator_id/operator_name = the latest ' +
          'production_stage_events row of the job with an operator (production_jobs has no ' +
          'operator column); started_at = that job\'s earliest stage event with ' +
          'status=started; qc_failures = SUM(qc_records.failed_qty), 0 when no QC record; ' +
          'cards_total = the quote\'s single quote_items.qty (null when the quote has 0 or ' +
          'more than 1 line item — a mixed-product total would be misleading). ' +
          'No source in the schema, so returned as null, not invented: cards_done ' +
          '(no per-job completed-count column), qc_approved (no qc_approved column — QC ' +
          'state only exists as qc_records failures + stage events).',
      },
    };
  }

  /** Returns true iff the client is owned or serviced by the caller's vendor. */
  private async assertClientAccess(user: AuthedUser, clientId: string) {
    const sql = `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`;
    const res = await this.pool.query(sql, [clientId, user.vendor]);
    return res.rowCount === 1;
  }

  /**
   * GET /vendor/projects — the vendor's projects under clients it owns OR
   * services (C53 visibility, same join as print-jobs). Real columns only.
   */
  async projects(user: AuthedUser) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT p.id, p.client_id, c.name AS client_name, p.name, p.product_kind,
              p.status, p.created_at, p.updated_at
         FROM projects p
         JOIN clients c ON c.id = p.client_id
        WHERE p.deleted_at IS NULL
          AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
        ORDER BY p.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_projects' } };
    return {
      data: res.rows.map((r) => ({
        id: r.id,
        client_id: r.client_id ?? null,
        client_name: r.client_name ?? null,
        name: r.name ?? null,
        product_kind: r.product_kind ?? null,
        status: r.status ?? null,
        created_at: r.created_at ?? null,
        updated_at: r.updated_at ?? null,
      })),
      meta: { reason: 'Real: projects under clients owned OR serviced by this vendor (C53).' },
    };
  }

  /**
   * GET /vendor/quotes — the vendor's quotes (quote → project → client, C53).
   * Real columns: id, version, status, total_amount, currency, accepted_at.
   */
  async quotes(user: AuthedUser) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT q.id, q.project_id, p.name AS project_name, c.name AS client_name,
              q.version, q.status, q.total_amount, q.currency, q.accepted_at, q.created_at
         FROM quotes q
         JOIN projects p ON p.id = q.project_id
         JOIN clients c ON c.id = p.client_id
        WHERE p.deleted_at IS NULL
          AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
        ORDER BY q.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_quotes' } };
    return {
      data: res.rows.map((r) => ({
        id: r.id,
        project_id: r.project_id ?? null,
        project_name: r.project_name ?? null,
        client_name: r.client_name ?? null,
        version: Number(r.version) || 1,
        status: r.status ?? null,
        total_amount: r.total_amount != null ? Number(r.total_amount) : null,
        currency: r.currency ?? 'INR',
        accepted_at: r.accepted_at ?? null,
        created_at: r.created_at ?? null,
      })),
      meta: { reason: 'Real: quotes via project → client, scoped owner OR servicing (C53).' },
    };
  }

  /**
   * GET /vendor/quotes/:quoteId — ONE quote document (Screen 14 Quote builder:
   * From / Bill to / Issued / line items / totals). ADDITIVE read; `quotes()`
   * above and `POST /projects/:projectId/quotes` are untouched.
   *
   * Header = `quotes` + project + client with the SAME C53 scoping as
   * `quotes()`. Line items = `quote_items` (rows are written by orders.service
   * but were never read before this route).
   *
   * Honesty: the prototype shows CGST/SGST, a per-line discount, From/Bill-to
   * GSTIN, "valid until" and payment terms — none of those columns exist in the
   * schema (quotes: no tax/valid_until/payment-terms; quote_items: no discount;
   * clients/vendors: no gstin). They are NOT fabricated here: they stay null and
   * the reason is reported in `meta` so the UI renders `—`.
   *
   * No row / another vendor's quote → `{ data: null, meta: { reason:
   * 'QUOTE_NOT_FOUND' } }` (200 shape, mirrors the existing honesty style).
   */
  async quoteDetail(user: AuthedUser, quoteId: string) {
    this.assertVendorSide(user); // D-93: before the id guard, so 403 outranks 404
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(quoteId ?? ''))) {
      // D-60: `quotes.id` is a uuid column — a garbage path id would raise pg
      // 22P02 → 500. Refuse it before any query (404, same code as not-found).
      throw new NotFoundException({ code: 'QUOTE_NOT_FOUND' });
    }
    const headRes = await this.pool.query(
      `SELECT q.id, q.project_id, p.name AS project_name, c.name AS client_name,
              q.version, q.status, q.total_amount, q.currency, q.accepted_at,
              q.created_at, q.updated_at
         FROM quotes q
         JOIN projects p ON p.id = q.project_id
         JOIN clients c ON c.id = p.client_id
        WHERE q.id = $1
          AND p.deleted_at IS NULL
          AND (c.owner_vendor_id = $2 OR c.servicing_vendor_id = $2)`,
      [quoteId, user.vendor],
    );
    const row = headRes.rows[0];
    if (!row) return { data: null, meta: { reason: 'QUOTE_NOT_FOUND' } };

    const itemsRes = await this.pool.query(
      `SELECT id, description, qty, unit_price, created_at
         FROM quote_items
        WHERE quote_id = $1
        ORDER BY created_at`,
      [quoteId],
    );
    const items = itemsRes.rows.map((r) => {
      const qty = r.qty != null ? Number(r.qty) : 0;
      const unitPrice = r.unit_price != null ? Number(r.unit_price) : null;
      return {
        id: r.id,
        description: r.description ?? null,
        qty,
        unit_price: unitPrice,
        // amount is COMPUTED from the stored line (no stored amount column).
        amount: Number((qty * (unitPrice ?? 0)).toFixed(2)),
      };
    });
    const subtotal = Number(items.reduce((s, i) => s + i.amount, 0).toFixed(2));

    return {
      data: {
        id: row.id,
        project_id: row.project_id ?? null,
        project_name: row.project_name ?? null,
        client_name: row.client_name ?? null,
        version: Number(row.version) || 1,
        status: row.status ?? null,
        total_amount: row.total_amount != null ? Number(row.total_amount) : null,
        currency: row.currency ?? 'INR',
        accepted_at: row.accepted_at ?? null,
        created_at: row.created_at ?? null,
        updated_at: row.updated_at ?? null,
        items,
      },
      meta: {
        itemsSource: 'quote_items',
        subtotal,
        taxRatePct: null,
        taxReason: 'no tax column on quotes — CGST/SGST not stored',
        discountReason: 'no discount column on quote_items — per-line discount not stored',
        gstinReason: 'no GSTIN column on clients/vendors — From/Bill-to GSTIN not stored',
        validUntilReason: 'no valid_until column on quotes',
        advanceReason: 'no payment-terms column on quotes',
      },
    };
  }

  /**
   * GET /vendor/proofs — the vendor's proofs (proof → project → client, C53).
   * Real columns: id, version, status, watermarked_pdf_url.
   */
  async proofs(user: AuthedUser) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT pr.id, pr.project_id, p.name AS project_name, c.name AS client_name,
              pr.version, pr.status, pr.watermarked_pdf_url, pr.created_at, pr.updated_at
         FROM proofs pr
         JOIN projects p ON p.id = pr.project_id
         JOIN clients c ON c.id = p.client_id
        WHERE p.deleted_at IS NULL
          AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
        ORDER BY pr.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_proofs' } };
    return {
      data: res.rows.map((r) => ({
        id: r.id,
        project_id: r.project_id ?? null,
        project_name: r.project_name ?? null,
        client_name: r.client_name ?? null,
        version: Number(r.version) || 1,
        status: r.status ?? null,
        watermarked_pdf_url: r.watermarked_pdf_url ?? null,
        created_at: r.created_at ?? null,
        updated_at: r.updated_at ?? null,
      })),
      meta: { reason: 'Real: proofs via project → client, scoped owner OR servicing (C53).' },
    };
  }

  /**
   * GET /vendor/dispatches — shipments + dispatch-readiness for the vendor's
   * print orders (shipment → print_order → project → client, C53). Real
   * columns: status, quantities, tracking, dates. Dispatch-readiness joins
   * per order (qc_approved / packed_quantity / dispatch_docs_ok).
   */
  async dispatches(user: AuthedUser) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT s.id, s.print_order_id, po.order_no, c.name AS client_name,
              s.status, s.channel_code, s.carrier_name, s.tracking_no, s.awb_no,
              s.dispatched_qty, s.pending_qty, s.received_qty, s.distributed_qty,
              s.dispatch_date, s.shipped_at, s.delivered_at,
              dr.qc_approved, dr.packed_quantity, dr.dispatch_docs_ok
         FROM shipments s
         JOIN print_orders po ON po.id = s.print_order_id
         JOIN projects p ON p.id = po.project_id
         JOIN clients c ON c.id = p.client_id
         LEFT JOIN dispatch_readiness dr ON dr.order_id = s.print_order_id
        WHERE p.deleted_at IS NULL
          AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
        ORDER BY s.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_dispatches' } };
    return {
      data: res.rows.map((r) => ({
        id: r.id,
        print_order_id: r.print_order_id ?? null,
        order_no: r.order_no ?? null,
        client_name: r.client_name ?? null,
        status: r.status ?? null,
        channel_code: r.channel_code ?? null,
        carrier_name: r.carrier_name ?? null,
        tracking_no: r.tracking_no ?? null,
        awb_no: r.awb_no ?? null,
        dispatched_qty: Number(r.dispatched_qty) || 0,
        pending_qty: Number(r.pending_qty) || 0,
        received_qty: Number(r.received_qty) || 0,
        distributed_qty: Number(r.distributed_qty) || 0,
        dispatch_date: r.dispatch_date ?? null,
        shipped_at: r.shipped_at ?? null,
        delivered_at: r.delivered_at ?? null,
        qc_approved: r.qc_approved ?? null,
        packed_quantity: r.packed_quantity != null ? Number(r.packed_quantity) : null,
        dispatch_docs_ok: r.dispatch_docs_ok ?? null,
      })),
      meta: { reason: 'Real: shipments + dispatch readiness via print_order → project → client, C53.' },
    };
  }

  /**
   * GET /vendor/overview — ONE aggregate call for the dashboard. Real counts
   * only. Status mapping follows the real print_orders.status enum
   * (draft|confirmed|released|ready_for_dispatch|dispatched|closed):
   *   open_orders     = not closed (any in-flight state)
   *   awaiting_confirm = draft (created, not yet confirmed)
   *   in_production   = confirmed/released/ready_for_dispatch (queued + in the pipeline)
   */
  async overview(user: AuthedUser) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT
        (SELECT COUNT(*)::int FROM clients c
          WHERE c.deleted_at IS NULL
            AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)) AS clients,
        (SELECT COUNT(*)::int FROM students s
          WHERE s.deleted_at IS NULL
            AND s.client_id IN (SELECT id FROM clients c
              WHERE c.deleted_at IS NULL
                AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1))) AS students,
        (SELECT COUNT(*)::int FROM projects p
          JOIN clients c ON c.id = p.client_id
          WHERE p.deleted_at IS NULL
            AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)) AS projects,
        (SELECT COUNT(*)::int FROM print_orders po
          JOIN projects p ON p.id = po.project_id
          JOIN clients c ON c.id = p.client_id
          WHERE p.deleted_at IS NULL
            AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
            AND po.status <> 'closed') AS open_orders,
        (SELECT COUNT(*)::int FROM print_orders po
          JOIN projects p ON p.id = po.project_id
          JOIN clients c ON c.id = p.client_id
          WHERE p.deleted_at IS NULL
            AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
            AND po.status = 'draft') AS awaiting_confirm,
        (SELECT COUNT(*)::int FROM print_orders po
          JOIN projects p ON p.id = po.project_id
          JOIN clients c ON c.id = p.client_id
          WHERE p.deleted_at IS NULL
            AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
            AND po.status IN ('confirmed','released','ready_for_dispatch')) AS in_production`,
      [user.vendor],
    );
    const r = res.rows[0] ?? {};
    return {
      data: {
        clients: Number(r.clients) || 0,
        students: Number(r.students) || 0,
        projects: Number(r.projects) || 0,
        open_orders: Number(r.open_orders) || 0,
        awaiting_confirm: Number(r.awaiting_confirm) || 0,
        in_production: Number(r.in_production) || 0,
      },
      meta: { reason: 'Real counts from clients/students/projects/print_orders, scoped owner OR servicing (C53). Status map: draft=awaiting confirm, confirmed/released/ready_for_dispatch=in production.' },
    };
  }

  /**
   * GET /vendor/my-orders — the public-catalog orders placed THROUGH this
   * vendor (`public_orders.vendor_id`). Own scope only (BR-004): the vendor_id
   * filter IS the tenant boundary, and the client join keeps a deleted school
   * out. Real columns only.
   */
  async myOrders(user: AuthedUser) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT po.id, po.public_ref, po.order_id, po.project_id,
              p.name AS project_name, c.id AS client_id, c.name AS client_name,
              po.amount_total, po.advance_amount, po.payment_status,
              po.payment_link, po.payment_ref, po.created_at, po.updated_at
         FROM public_orders po
         JOIN clients c ON c.id = po.client_id AND c.deleted_at IS NULL
         LEFT JOIN projects p ON p.id = po.project_id
        WHERE po.vendor_id = $1
        ORDER BY po.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_my_orders' } };
    return {
      data: res.rows.map((r) => ({
        id: r.id,
        public_ref: r.public_ref ?? null,
        order_id: r.order_id ?? null,
        project_id: r.project_id ?? null,
        project_name: r.project_name ?? null,
        client_id: r.client_id ?? null,
        client_name: r.client_name ?? null,
        amount_total: r.amount_total != null ? Number(r.amount_total) : null,
        advance_amount: r.advance_amount != null ? Number(r.advance_amount) : null,
        payment_status: r.payment_status ?? null,
        payment_link: r.payment_link ?? null,
        payment_ref: r.payment_ref ?? null,
        created_at: r.created_at ?? null,
        updated_at: r.updated_at ?? null,
      })),
      meta: { reason: 'Real: public-catalog orders placed through this vendor (public_orders.vendor_id), own scope only (BR-004).' },
    };
  }

  /**
   * GET /vendor/tickets — support tickets (complaints) assigned to this vendor
   * for a client it owns or services. The school-side complaints routes are
   * @RequireScope('client') and 403 a vendor token, so this is the vendor-side
   * read behind the "Support" screen. Both the assignment AND the client scope
   * must match (empty-not-leak: a foreign ticket is simply absent).
   */
  async tickets(user: AuthedUser) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: null, meta: { reason: 'no_vendor_scope' } };
    const res = await this.pool.query(
      `SELECT cm.id, cm.subject, cm.status, cm.priority,
              cm.created_at, cm.updated_at, cm.assigned_at, cm.response_by,
              cm.resolution_by, cm.responded_at, cm.resolved_at, cm.closed_at,
              cm.reopen_count, c.id AS client_id, c.name AS client_name
         FROM complaints cm
         JOIN clients c ON c.id = cm.client_id AND c.deleted_at IS NULL
        WHERE cm.deleted_at IS NULL
          AND cm.assigned_to_vendor_id = $1
          AND (c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1)
        ORDER BY cm.created_at DESC`,
      [user.vendor],
    );
    if (res.rows.length === 0) return { data: null, meta: { reason: 'no_tickets' } };
    return {
      data: res.rows.map((r) => ({
        id: r.id,
        subject: r.subject ?? null,
        status: r.status ?? null,
        priority: r.priority ?? null,
        client_id: r.client_id ?? null,
        client_name: r.client_name ?? null,
        created_at: r.created_at ?? null,
        updated_at: r.updated_at ?? null,
        assigned_at: r.assigned_at ?? null,
        response_by: r.response_by ?? null,
        resolution_by: r.resolution_by ?? null,
        responded_at: r.responded_at ?? null,
        resolved_at: r.resolved_at ?? null,
        closed_at: r.closed_at ?? null,
        reopen_count: Number(r.reopen_count) || 0,
      })),
      meta: { reason: 'Real: complaints assigned to this vendor for a client it owns OR services (C53/C37).' },
    };
  }
}
