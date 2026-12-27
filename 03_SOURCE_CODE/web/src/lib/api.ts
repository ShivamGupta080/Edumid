/**
 * Thin API client for the NestJS backend.
 *
 * Security invariants reflected here:
 * - The web console NEVER decides authorization. Every screen calls the API,
 *   which re-checks permission + scope server-side (AGENTS.md hard rule).
 * - The role is never trusted from the client; it comes from the verified token.
 * - Refresh token is stored in an httpOnly cookie (set by backend); the access
 *   token lives in memory only for the lifetime of a page session.
 */

const API_BASE = '/api/v1';

export interface ApiError {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  requestId?: string;
}

async function request<T>(
  path: string,
  options: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...init } = options;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    body: json !== undefined ? JSON.stringify(json) : init.body,
    credentials: 'include', // send httpOnly refresh cookie
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data as ApiError;
    throw Object.assign(new Error(err.message || 'Request failed'), {
      code: err.code,
      fieldErrors: err.fieldErrors,
      status: res.status,
    });
  }
  return data as T;
}

export const api = {
  signUpVendor: (body: { name: string; email: string; phone: string; password: string }) =>
    request<{
      userId: string;
      status: string;
      accessToken: string;
      nextStep: string;
      applicationCode?: string;
      _dev?: { otpCode?: string; emailToken?: string };
    }>(
      '/auth/signup/vendor',
      { method: 'POST', json: body },
    ),

  /**
   * Verify the mobile OTP (BR-021/030). Authenticated by the RESTRICTED token
   * returned from signUpVendor (MR-3: a pending account may reach only the
   * verification routes — never data). Backend route: POST /auth/verify-otp
   * with { code } (6 digits).
   */
  verifyOtp: (token: string, code: string) =>
    request<{ verified: string }>('/auth/verify-otp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      json: { code },
    }),

  /**
   * Verify email (BR-021) with the opaque single-use token from the emailed
   * link. Backend route: POST /auth/verify-email with { token }. Also
   * authenticated by the restricted token.
   */
  verifyEmail: (token: string, emailToken: string) =>
    request<{ verified: string }>('/auth/verify-email', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      json: { token: emailToken },
    }),

  /**
   * Login. The backend resolves the role; we only display it. The access token
   * is kept in memory/sessionStorage for the page session (refresh lives in an
   * httpOnly cookie). Authorization is always re-checked server-side.
   */
  /**
   * Login (spec §4). The backend resolves the role/context; we only display
   * it. `identifier` is the Mobile/User-ID/email field from §4.1 — TODAY the
   * contract only accepts `email`, so a plain email identifier maps straight
   * through. Mobile/User-ID login needs the backend identifier lookup (§4.2)
   * which is not built yet; until then non-email identifiers are rejected
   * client-side with a clear message rather than silently mis-sent.
   * `schoolCode` narrows the lookup server-side (§4.1) — sent only when present.
   * `vendorCode` is the §D-021 vendor authenticator for vendor-admin /
   * vendor-staff accounts (main vendor or sub-vendor) — sent only when present;
   * the backend answers 403 VENDOR_CODE_MISMATCH / NOT_A_VENDOR on a bad code.
   */
  login: (body: {
    email?: string;
    identifier?: string;
    password: string;
    schoolCode?: string;
    vendorCode?: string;
    persistentLogin?: boolean;
  }) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      json: {
        // Backend DTO: { email|identifier, password, schoolCode?, vendorCode?, persistentLogin? }
        email: body.email ?? body.identifier,
        password: body.password,
        ...(body.vendorCode ? { vendorCode: body.vendorCode } : {}),
        ...(body.persistentLogin ? { persistentLogin: true } : {}),
      },
    }),

  /** Verify a TOTP code at sign-in challenge (C60). Requires an auth token. */
  mfaVerify: (token: string, code: string, challenge?: string) =>
    request<{ verified: boolean }>(
      '/auth/mfa/verify',
      {
        method: 'POST',
        json: challenge ? { code, challenge } : { code },
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  /** Begin TOTP enrolment — where the §11 "enrol MFA" redirect lands. */
  mfaEnroll: (token: string) =>
    request<{ method: string; secret: string }>(
      '/auth/mfa/enroll',
      { method: 'POST', headers: { Authorization: `Bearer ${token}` }, }
    ),

  /** Confirm TOTP enrolment with a valid code. */
  mfaConfirm: (token: string, code: string) =>
    request<{ mfaEnabled: boolean }>(
      '/auth/mfa/confirm',
      {
        method: 'POST',
        json: { code },
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  /** Rotate the refresh token (kept for completeness of the session flow). */
  refresh: (refreshToken: string) =>
    request<LoginResponse>('/auth/refresh', { method: 'POST', json: { refreshToken } }),

  /** Revoke the refresh token (C61). */
  logout: (refreshToken: string) =>
    request<void>('/auth/logout', { method: 'POST', json: { refreshToken } }),

  /** List the caller's scoped clients (empty for non-vendor roles, never a leak). */
  listClients: (token: string) =>
    request<{ data: { id: string; school_code: string; name: string }[] }>('/clients', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  /** Students enrolled in one client. Scoped server-side to the caller. */
  listStudents: (token: string, clientId: string) =>
    request<{ data: Student[] }>(`/clients/${clientId}/students`, {
      headers: { Authorization: `Bearer ${token}` },
    }),

  /** Upload a student photo. Body is JSON (filename + base64 data + mime). */
  uploadPhoto: (
    token: string,
    clientId: string,
    body: { student_id: string; filename: string; data_base64: string; mime: string },
  ) =>
    request<{ id?: string; status?: string }>(`/clients/${clientId}/photos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      json: body,
    }),

  /** Fetch the card design/template payload for one client. */
  getTemplate: (token: string, clientId: string) =>
    request<TemplatePayload>(`/clients/${clientId}/template`, {
      headers: { Authorization: `Bearer ${token}` },
    }),

  /** Persist an edited design payload (lands with a template-version endpoint). */
  saveTemplate: (token: string, clientId: string, body: TemplatePayload) =>
    request<{ status?: string; version?: number }>(`/clients/${clientId}/template`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      json: body,
    }),

  /** Rendered ID-card payload for one student (design + student field values). */
  getCard: (token: string, clientId: string, studentId: string) =>
    request<CardPayload>(`/clients/${clientId}/students/${studentId}/card`, {
      headers: { Authorization: `Bearer ${token}` },
    }),

  /** Kick off batch generation of cards for every student in the client. */
  batchCards: (token: string, clientId: string) =>
    request<{ status?: string; queued?: number; jobId?: string }>(
      `/clients/${clientId}/students/cards/batch`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  /** Super-admin: pending vendor applications awaiting a decision. */
  listApplications: (token: string) =>
    request<{ data: VendorApplication[] }>('/vendor/applications', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  approveApplication: (token: string, id: string) =>
    request<{ status?: string }>(`/vendor/applications/${id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),

  rejectApplication: (token: string, id: string) =>
    request<{ status?: string }>(`/vendor/applications/${id}/reject`, {
      method: 'POST',
      headers: auth(token),
    }),
};

/* ============================================================================
 * Vendor portal endpoints (Wave 1).
 * Every call sends the in-memory access token; the backend re-checks vendor
 * scope + client ownership server-side (AGENTS.md — never trust the client).
 * Route map verified against the NestJS controllers under src/modules/.
 * `auth()` builds the bearer header; we never trust a client-supplied role.
 * ========================================================================== */

function auth(token: string): Record<string, string> {
  return { Authorization: 'Bearer ' + token };
}

export const vendorApi = {
  // clients/clients.controller.ts — GET /clients
  listClients: (token: string) =>
    request<{ data: { id: string; school_code: string; name: string }[] }>('/clients', {
      headers: auth(token),
    }),

  // data/students.controller.ts — GET /clients/:clientId/students
  listStudents: (token: string, clientId: string) =>
    request<{ data: Student[] }>(`/clients/${clientId}/students`, {
      headers: auth(token),
    }),

  // data/students.controller.ts — GET /clients/:clientId/students/roster-counts
  rosterCounts: (token: string, clientId: string) =>
    request<{ data?: { class_id: string; class_name: string; student_count: string | number }[] }>(
      `/clients/${clientId}/students/roster-counts`,
      {
        headers: auth(token),
      },
    ),

  // data/imports.controller.ts — GET /clients/:clientId/imports
  listImports: (token: string, clientId: string) =>
    request<{ data: unknown[] }>(`/clients/${clientId}/imports`, {
      headers: auth(token),
    }),

  // data/imports.controller.ts — POST /clients/:clientId/imports/students
  importStudents: (
    token: string,
    clientId: string,
    body: Record<string, unknown>,
  ) =>
    request<{ status?: string; imported?: number; errors?: unknown[] }>(
      `/clients/${clientId}/imports/students`,
      { method: 'POST', headers: auth(token), json: body },
    ),

  // photos/photos.controller.ts — GET /clients/:clientId/photos
  listPhotos: (token: string, clientId: string) =>
    request<{ data: unknown[] }>(`/clients/${clientId}/photos`, {
      headers: auth(token),
    }),

  // photos/photos.controller.ts — POST bulk ops (read the controller for body).
  bulkPhotos: (token: string, clientId: string, body: Record<string, unknown>) =>
    request<{ batchId?: string; queued?: number }>(
      `/clients/${clientId}/photos/bulk`,
      { method: 'POST', headers: auth(token), json: body },
    ),

  bulkMatchPhotos: (token: string, clientId: string, body: Record<string, unknown>) =>
    request<{ status?: string }>(`/clients/${clientId}/photos/bulk-match`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  // finance/finance.controller.ts — GET /clients/:clientId/invoices
  listInvoices: (token: string, clientId: string) =>
    request<{ data: unknown[] }>(`/clients/${clientId}/invoices`, {
      headers: auth(token),
    }),

  // finance/finance.controller.ts — POST /clients/:clientId/invoices
  issueInvoice: (token: string, clientId: string, body: Record<string, unknown>) =>
    request<{ id?: string; status?: string }>(`/clients/${clientId}/invoices`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  // finance/finance.controller.ts — POST /invoices/:invoiceId/initiate-payment
  initiateInvoicePayment: (token: string, invoiceId: string) =>
    request<{ status?: string; paymentUrl?: string }>(
      `/invoices/${invoiceId}/initiate-payment`,
      { method: 'POST', headers: auth(token) },
    ),

  // orders/orders.controller.ts — POST /projects/:projectId/quotes
  // backend answers {data:{quote_id,status:'draft'}} (orders.service.ts:79) — the
  // whole envelope, `request()` does not unwrap it.
  createQuote: (token: string, projectId: string, body: Record<string, unknown>) =>
    request<{ data?: { quote_id?: string; status?: string } }>(`/projects/${projectId}/quotes`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  // orders/orders.controller.ts — POST /projects/:projectId/print-orders
  // backend answers {data:{id,order_no,status:'confirmed'}} (orders.service.ts:128).
  createPrintOrder: (token: string, projectId: string, body: Record<string, unknown>) =>
    request<{ data?: { id?: string; order_no?: string; status?: string } }>(
      `/projects/${projectId}/print-orders`,
      { method: 'POST', headers: auth(token), json: body },
    ),

  // orders/orders.controller.ts — POST /print-orders/:orderId/release
  // backend answers {data:{print_order_id,job_id,status:'released'}} (orders.service.ts:151).
  releasePrintOrder: (token: string, orderId: string) =>
    request<{ data?: { print_order_id?: string; job_id?: string; status?: string } }>(`/print-orders/${orderId}/release`, {
      method: 'POST',
      headers: auth(token),
    }),

  // orders/orders.controller.ts — POST /production-jobs/:jobId/{start-printing,qc}
  // backend answers {data:{job_id,status:'in_progress'}} (orders.service.ts:166).
  startPrinting: (token: string, jobId: string) =>
    request<{ data?: { job_id?: string; status?: string } }>(`/production-jobs/${jobId}/start-printing`, {
      method: 'POST',
      headers: auth(token),
    }),

  productionQc: (token: string, jobId: string, body: Record<string, unknown>) =>
    request<{ status?: string }>(`/production-jobs/${jobId}/qc`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  // delivery/deliveries.controller.ts (base /orders)
  readyForDispatch: (token: string, orderId: string) =>
    request<{ status?: string }>(`/orders/${orderId}/ready-for-dispatch`, {
      method: 'POST',
      headers: auth(token),
    }),

  dispatchOrder: (token: string, orderId: string, body: Record<string, unknown>) =>
    request<{ status?: string; shipmentId?: string }>(`/orders/${orderId}/dispatch`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  listShipments: (token: string, orderId: string) =>
    request<{ data: unknown[] }>(`/orders/${orderId}/shipments`, {
      headers: auth(token),
    }),
};

/* ============================================================================
 * Sub Vendor console (Operations slice) — /sub-vendor.
 * A Sub Vendor is a vendor with kind='sub_vendor' and a parent_vendor_id
 * (BR-001, C43/C70). Its scope is ITS OWN clients (owner_vendor_id = its own
 * `vendor` claim — NOT the parent's portfolio) and its own print jobs
 * (owner OR servicing, C53). Every call re-checks scope server-side; the
 * client never authorizes (AGENTS.md). Endpoints verified against the NestJS
 * controllers:
 *   GET /clients                          ✅ vendor scope, own clients
 *   GET /clients/:id/students             ✅ client-scoped ownership
 *   GET /clients/:id/students/roster-counts ✅ client-scoped
 *   GET /clients/:id/photos               ✅ client-scoped
 *   GET /clients/:id/imports              ✅ client-scoped
 *   GET /vendor/print-jobs                ✅ vendor scope (owner OR servicing)
 *   GET /vendor/profile                   ✅ vendor scope
 *   GET /public/catalog                   ✅ shared catalogue
 *   GET /projects                         ❌ platform/campus read only (403 for
 *                                            vendor scope) — FLAGGED, no
 *                                            vendor-scoped project list exists.
 *   (vendor proof list)                   ❌ no vendor-scoped proof endpoint —
 *                                            FLAGGED.
 * Honest rule (AGENTS.md): never fabricate a number; a flagged screen renders
 * an empty state + a note naming the missing endpoint, never mock data.
 * ========================================================================== */
/**
 * One row of `GET /clients/:clientId/templates` — the shape
 * `TemplatesService.shapeTemplateRow` returns (backend/src/modules/photos/
 * templates.service.ts:130). `orientation` / `fields_count` are read out of the
 * latest `design_json` and are `null` when the tenant never stored them — the
 * screen renders `—`, never a sample value.
 */
export interface SvTemplateRow {
  id: string;
  name: string;
  product_kind: string | null;
  latest_version: number | null;
  /** 'v3' or 'v3 draft' — null when the template has no version at all. */
  latest_label: string | null;
  approved_versions: number[];
  /** 'v1, v2, v3' — null when nothing is approved yet. */
  approved_label: string | null;
  status: 'approved' | 'draft' | 'empty';
  orientation: string | null;
  fields_count: number | null;
  used_by: { project_id: string; project_name: string | null; client_name: string | null; version: number }[];
  used_by_count: number;
  /**
   * Screen 11 parity fields the prototype shows and the list endpoint does NOT
   * send yet (`templates.service.ts:102-112` selects name, versions, design_json,
   * used_by only). They stay optional so the UI can render them the moment the
   * backend adds them; until then the screen prints `—`, never a made-up name.
   *   · author      — the prototype's draft chip "Draft v3 · Pooja"
   *   · assigned_by — who assigned the layout to the school (drawer)
   *   · created_at  — the template's created date (drawer)
   */
  author?: string | null;
  assigned_by?: string | null;
  created_at?: string | null;
}

/**
 * One row of `GET /vendor/proofs` (vendor.controller.ts:136 · C53 joins
 * project → client). Screen 12 renders exactly these columns and `—` for
 * anything the endpoint does not send (`watermarked_pdf_url` is `null` until a
 * PDF is attached). The prototype's extra cells (class checks, the school
 * reviewer's name, a change note) have no column anywhere, so they render `—`.
 */
export interface SvProofRow {
  id: string;
  project_id: string | null;
  project_name: string | null;
  client_name: string | null;
  version: number;
  /** draft | review | approved | changes_requested (proofs.status). */
  status: string | null;
  watermarked_pdf_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/**
 * One row of `GET /tasks` (tasks.controller.ts:42 → tasks.service.ts:199 list,
 * projection at :320). Vendor scope sees the INTERNAL tasks assigned to their
 * vendor org (`assigned_to_vendor_id = user.vendor`), C51 — never another
 * tenant's row. `overdue` is derived server-side (deadline < now() AND
 * status <> 'done'). The response carries NO school name and NO assignee name
 * (only `client_id` / `assigned_to_user_id` ids), so screen 13 resolves the
 * school through `GET /clients` and prints `—` for the assignee — never an
 * invented name.
 */
export interface Task {
  id: string;
  client_id?: string | null;
  project_id?: string | null;
  order_id?: string | null;
  title: string;
  detail?: string | null;
  /** todo | in_progress | done | blocked (TASK_STATUSES, tasks.dto.ts:17). */
  status: 'todo' | 'in_progress' | 'done' | 'blocked';
  /** Critical | High | Medium | Low (TASK_PRIORITIES, tasks.dto.ts:20). */
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  deadline?: string | null;
  client_visible?: boolean;
  /** INTERNAL (C51) — null for a school scope, present for a vendor scope. */
  notes?: string | null;
  assigned_to_vendor_id?: string | null;
  assigned_to_user_id?: string | null;
  created_by?: string | null;
  is_blocker?: boolean;
  overdue?: boolean;
  created_at?: string;
  updated_at?: string;
}

/** Body of `POST /tasks` (CreateTaskDto, tasks.dto.ts:30). A vendor token has
 *  no `client` claim, so `client_id` is REQUIRED for this console's scope
 *  (tasks.service.ts:137) and must belong to the caller's own vendor. */
export interface CreateTaskBody {
  client_id: string;
  title: string;
  project_id?: string;
  detail?: string;
  status?: Task['status'];
  priority?: Task['priority'];
  deadline?: string;
  client_visible?: boolean;
  notes?: string;
  is_blocker?: boolean;
}

/** Body of `PATCH /tasks/:id` (UpdateTaskDto, tasks.dto.ts:51). */
export interface UpdateTaskBody {
  title?: string;
  detail?: string;
  status?: Task['status'];
  priority?: Task['priority'];
  deadline?: string;
  client_visible?: boolean;
  notes?: string;
  is_blocker?: boolean;
}

/**
 * One line of `GET /vendor/quotes/:quoteId` — a `quote_items` row
 * (orders.service.ts createQuote :73-77 inserts quote_id/description/qty/
 * unit_price; `amount` is the server's own stored total for the line).
 */
export interface SvQuoteItem {
  id: string;
  description: string | null;
  qty: number | null;
  unit_price: number | null;
  amount: number | null;
}

/**
 * `data` of `GET /vendor/quotes/:quoteId` — the list-row fields plus the line
 * items. The prototype's document also prints GSTIN, valid-until, advance,
 * per-line discount and a tax rate; NONE of those exist as columns, so the
 * server sends them as `null` and screen 14 prints `—` with the matching
 * `meta.*Reason`.
 */
export interface SvQuoteDetail {
  id: string;
  project_id: string | null;
  project_name?: string | null;
  client_name?: string | null;
  version?: number | null;
  status?: string | null;
  total_amount?: number | null;
  currency?: string | null;
  accepted_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  items?: SvQuoteItem[];
}

/**
 * `meta` of `GET /vendor/quotes/:quoteId` — the honest-gap reasons. A missing
 * key means "the server did not say"; screen 14 still prints `—`, never a
 * number. `QUOTE_NOT_FOUND` (with `data: null`) is the unknown-id answer.
 */
export interface SvQuoteDetailMeta {
  itemsSource?: string;
  subtotal?: number | null;
  taxRatePct?: number | null;
  taxReason?: string;
  discountReason?: string;
  gstinReason?: string;
  validUntilReason?: string;
  advanceReason?: string;
  reason?: string;
}

export const subVendorApi = {
  /** GET /clients — the sub-vendor's OWN clients (never the parent's). */
  listClients: (token: string) =>
    request<{ data: { id: string; school_code: string; name: string }[] }>('/clients', {
      headers: auth(token),
    }),

  /** GET /clients/:id/students/roster-counts — per-class student counts. */
  rosterCounts: (token: string, clientId: string) =>
    request<{ data?: { class_id: string; class_name: string; student_count: string | number }[] }>(
      `/clients/${clientId}/students/roster-counts`,
      {
        headers: auth(token),
      },
    ),

  /** GET /clients/:id/students — roster (name/roll/admission/photo_url). */
  listStudents: (token: string, clientId: string) =>
    request<{ data: Student[] }>(`/clients/${clientId}/students`, {
      headers: auth(token),
    }),

  /** GET /clients/:id/photos — photo records for one client. */
  listPhotos: (token: string, clientId: string) =>
    request<{ data: Record<string, unknown>[] }>(`/clients/${clientId}/photos`, {
      headers: auth(token),
    }),

  /** GET /clients/:id/imports — import history for one client. */
  listImports: (token: string, clientId: string) =>
    request<{ data: Record<string, unknown>[] }>(`/clients/${clientId}/imports`, {
      headers: auth(token),
    }),

  /** GET /vendor/print-jobs — the vendor's print orders (owner OR servicing). */
  printJobs: (token: string) =>
    request<{
      data: {
        order_id: string;
        order_no: string | null;
        status: string | null;
        project_id: string | null;
        project_name: string | null;
        product_kind: string | null;
        client_id: string | null;
        client_name: string | null;
        confirmed_at: string | null;
        released_at: string | null;
        created_at: string | null;
        job_count: number;
        version: number | null;
        quote_id: string | null;
      }[];
      meta?: { reason?: string };
    }>('/vendor/print-jobs', { headers: auth(token) }),

  /** GET /vendor/production-jobs — JOB-level rows of the vendor's production
   *  floor (screen 17 Production floor: queued → released → printing → QC →
   *  completed). Same vendor scope as print-jobs (owner OR servicing, C53).
   *  `cards_done` / `qc_approved` are returned as null — the schema has no
   *  source for them (vendor.service.ts:434,438). */
  productionJobs: (token: string) =>
    request<{
      data: {
        job_id: string;
        print_order_id: string | null;
        order_no: string | null;
        status: string | null;
        project_id: string | null;
        project_name: string | null;
        client_id: string | null;
        client_name: string | null;
        released_at: string | null;
        started_at: string | null;
        qc_approved: boolean | null;
        operator_id: string | null;
        operator_name: string | null;
        cards_total: number | null;
        cards_done: number | null;
        qc_failures: number | null;
        quote_id: string | null;
        reprint_id: string | null;
        created_at: string | null;
      }[];
      meta?: { reason?: string };
    }>('/vendor/production-jobs', { headers: auth(token) }),

  /** GET /vendor/my-orders — public-catalog orders placed THROUGH this vendor. */
  myOrders: (token: string) =>
    request<{
      data: SvPublicOrder[] | null;
      meta?: { reason?: string };
    }>('/vendor/my-orders', { headers: auth(token) }),

  /**
   * GET /clients/:clientId/templates — templates of ONE client with their latest
   * version, approved versions, used-by and status (photos/templates.controller.ts
   * :41 · templates.service.ts list :104, @RequireScope('vendor') + campus ABAC).
   */
  clientTemplates: (token: string, clientId: string) =>
    request<{ data: SvTemplateRow[] }>(`/clients/${clientId}/templates`, { headers: auth(token) }),

  /**
   * POST /clients/:clientId/templates — "Assign template" on screen 11.
   *   · `{ template_id }` → the school gets its OWN copy of a library template at
   *     v1 draft (templates.service.ts assignExistingTemplate :52)
   *   · `{ name, design_json }` → a brand-new layout authored for this school
   *     (createTemplate :33, both @RequireScope('vendor') + campus ABAC)
   */
  assignTemplate: (
    token: string,
    clientId: string,
    body: { template_id?: string; name?: string; product_kind?: string; design_json?: Record<string, unknown> },
  ) =>
    request<{ data: { template_id: string; name: string; version: number; assigned_from?: string } }>(
      `/clients/${clientId}/templates`,
      { method: 'POST', headers: auth(token), json: body },
    ),

  /**
   * PATCH /clients/:clientId/templates/:templateId — rename / product kind, or a
   * design edit that opens a NEW draft version (BR-073; approved versions stay
   * frozen — templates.service.ts updateTemplate :175).
   */
  updateTemplate: (
    token: string,
    clientId: string,
    templateId: string,
    body: { name?: string; product_kind?: string; design_json?: Record<string, unknown> },
  ) =>
    request<{ data: { template_id: string; name: string; product_kind: string; version: number | null } }>(
      `/clients/${clientId}/templates/${encodeURIComponent(templateId)}`,
      { method: 'PATCH', headers: auth(token), json: body },
    ),

  /**
   * DELETE /clients/:clientId/templates/:templateId — remove a template from a
   * school. Answers 409 `TEMPLATE_IN_USE` while a project design instance uses it
   * (templates.service.ts deleteTemplate :221).
   */
  deleteTemplate: (token: string, clientId: string, templateId: string) =>
    request<{ data: { template_id: string; deleted: boolean } }>(
      `/clients/${clientId}/templates/${encodeURIComponent(templateId)}`,
      { method: 'DELETE', headers: auth(token) },
    ),

  /** GET /vendor/profile — the sub-vendor's own vendor identity. */
  profile: (token: string) =>
    request<Record<string, unknown>>('/vendor/profile', { headers: auth(token) }),

  /** GET /public/catalog — EDUM_CATALOG (the one shared live source). */
  catalogue: (token: string) =>
    request<{
      data: { id: string; sku: string; name: string; category: string; rate?: number; unit?: string }[];
      total?: number;
    }>('/public/catalog', { headers: auth(token) }),

  /** GET /vendor/projects — projects under clients owned OR serviced (C53). */
  projects: (token: string) =>
    request<{
      data: {
        id: string;
        client_id: string | null;
        client_name: string | null;
        name: string | null;
        product_kind: string | null;
        status: string | null;
        created_at: string | null;
        updated_at: string | null;
      }[];
      meta?: { reason?: string };
    }>('/vendor/projects', { headers: auth(token) }),

  /** GET /vendor/quotes — quotes via project → client (C53). */
  quotes: (token: string) =>
    request<{
      data: {
        id: string;
        project_id: string | null;
        project_name: string | null;
        client_name: string | null;
        version: number;
        status: string | null;
        total_amount: number | null;
        currency: string;
        accepted_at: string | null;
        created_at: string | null;
      }[];
      meta?: { reason?: string };
    }>('/vendor/quotes', { headers: auth(token) }),

  /**
   * GET /vendor/quotes/:quoteId — ONE quote with its line items, for the quote
   * document on screen 14 (Quote builder). Contract agreed with the backend
   * lane: `{ data: {…quote fields…, items, updated_at}, meta: {itemsSource,
   * subtotal, taxRatePct, taxReason, discountReason, gstinReason,
   * validUntilReason, advanceReason} }`; an unknown id answers
   * `{ data: null, meta: { reason: 'QUOTE_NOT_FOUND' } }`.
   * Verified live on the local backend (200 + quote_items + meta reasons).
   */
  quoteDetail: (token: string, quoteId: string) =>
    request<{ data: SvQuoteDetail | null; meta?: SvQuoteDetailMeta }>(
      `/vendor/quotes/${encodeURIComponent(quoteId)}`,
      { headers: auth(token) },
    ),

  /**
   * POST /quotes/:quoteId/accept — draft|sent → accepted, prices locked
   * (orders.controller.ts:17 · orders.service.ts:83, 404 QUOTE_NOT_FOUND,
   * 400 BAD_STATE on any other status).
   */
  acceptQuote: (token: string, quoteId: string) =>
    request<{ data: { quote_id: string; status: string } }>(
      `/quotes/${encodeURIComponent(quoteId)}/accept`,
      { method: 'POST', headers: auth(token) },
    ),

  /** GET /vendor/proofs — proofs via project → client (C53). */
  proofs: (token: string) =>
    request<{ data: SvProofRow[]; meta?: { reason?: string } }>('/vendor/proofs', {
      headers: auth(token),
    }),

  /**
   * GET /tasks — C51-filtered task list (tasks.controller.ts:42 ·
   * tasks.service.ts:199). Vendor scope = the INTERNAL tasks assigned to the
   * caller's vendor org (`assigned_to_vendor_id = $1`); the route carries no
   * scope decorator on purpose (mixed-actor route, controller docblock :9-20).
   * Answers 200 `{ data: [] }` when the vendor has none.
   */
  tasks: (token: string) =>
    request<{ data: Task[] }>('/tasks', { headers: auth(token) }),

  /**
   * GET /tasks/overdue — same C51 scope, `deadline < now() AND status <> 'done'`,
   * ordered by soonest deadline (tasks.controller.ts:48 · tasks.service.ts:217).
   */
  tasksOverdue: (token: string) =>
    request<{ data: Task[] }>('/tasks/overdue', { headers: auth(token) }),

  /**
   * POST /tasks — create a task / milestone (tasks.controller.ts:35, 201).
   * A vendor token carries no `client` claim, so `client_id` is required and is
   * validated against `owner_vendor_id / servicing_vendor_id = user.vendor`
   * (tasks.service.ts:152) — a foreign client answers 404 CLIENT_NOT_FOUND.
   * 400 VALIDATION on a status/priority outside the approved sets.
   */
  createTask: (token: string, body: CreateTaskBody) =>
    request<{ data: Task }>('/tasks', { method: 'POST', headers: auth(token), json: body }),

  /**
   * PATCH /tasks/:id — status / deadline / priority / client_visible / notes
   * (tasks.controller.ts:60 · tasks.service.ts:256). Allowed for the assigned
   * vendor, the creator or a Super Admin (C51): otherwise 403
   * TASK_UPDATE_NOT_PERMITTED. 404 TASK_NOT_FOUND for a foreign / unknown id.
   */
  updateTask: (token: string, id: string, body: UpdateTaskBody) =>
    request<{ data: Task }>(`/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: auth(token),
      json: body,
    }),

  /**
   * POST /projects/:projectId/proofs — a new proof for a project
   * (templates.controller.ts:83 → templates.service.ts:279 `createProof`,
   * inserts `proofs(project_id, version, status='draft', watermarked_pdf_url)`;
   * 201). 404 `PROJECT_NOT_FOUND` when the project is not the caller's.
   */
  createProof: (
    token: string,
    projectId: string,
    body: { version?: number; watermarked_pdf_url?: string },
  ) =>
    request<{ data: { id: string; status: string } }>(
      `/projects/${encodeURIComponent(projectId)}/proofs`,
      { method: 'POST', headers: auth(token), json: body },
    ),

  /**
   * POST /proofs/:proofId/review — record a decision, append-only
   * (templates.controller.ts:91 → templates.service.ts:292 `reviewProof`:
   * inserts `proof_reviews` and moves `proofs.status`). 404 `PROOF_NOT_FOUND`;
   * 400 `BAD_DECISION` when `decision` is not approved | changes_requested.
   */
  reviewProof: (
    token: string,
    proofId: string,
    body: { decision: 'approved' | 'changes_requested'; remarks?: string; tags?: Record<string, unknown> },
  ) =>
    request<{ data: { proof_id: string; status: string } }>(
      `/proofs/${encodeURIComponent(proofId)}/review`,
      { method: 'POST', headers: auth(token), json: body },
    ),

  /** GET /vendor/dispatches — shipments + dispatch readiness (C53). */
  dispatches: (token: string) =>
    request<{
      data: {
        id: string;
        print_order_id: string | null;
        order_no: string | null;
        client_name: string | null;
        status: string | null;
        channel_code: string | null;
        carrier_name: string | null;
        tracking_no: string | null;
        awb_no: string | null;
        dispatched_qty: number;
        pending_qty: number;
        received_qty: number;
        distributed_qty: number;
        dispatch_date: string | null;
        shipped_at: string | null;
        delivered_at: string | null;
        qc_approved: boolean | null;
        packed_quantity: number | null;
        dispatch_docs_ok: boolean | null;
      }[];
      meta?: { reason?: string };
    }>('/vendor/dispatches', { headers: auth(token) }),

  /** GET /vendor/overview — ONE aggregate call: real dashboard counts. */
  overview: (token: string) =>
    request<{
      data: {
        clients: number;
        students: number;
        projects: number;
        open_orders: number;
        awaiting_confirm: number;
        in_production: number;
      };
      meta?: { reason?: string };
    }>('/vendor/overview', { headers: auth(token) }),

  /**
   * POST /clients/:clientId/photos/:photoId/approve — the record's photo status
   * moves to 2 (Approved) and the attached photo asset's review_status follows.
   * (data-hub.controller.ts:71, DataHubService.setPhotoStatus :178).
   */
  approvePhoto: (token: string, clientId: string, photoId: string) =>
    request<{ data?: { photo_status?: number } }>(
      `/clients/${clientId}/photos/${encodeURIComponent(photoId)}/approve`,
      { method: 'POST', headers: auth(token) },
    ),

  /**
   * POST /clients/:clientId/photos/:photoId/reject — photo status 3 (Rejected).
   * Same route family as approve (data-hub.controller.ts:79).
   */
  rejectPhoto: (token: string, clientId: string, photoId: string) =>
    request<{ data?: { photo_status?: number } }>(
      `/clients/${clientId}/photos/${encodeURIComponent(photoId)}/reject`,
      { method: 'POST', headers: auth(token) },
    ),

  /**
   * PATCH /clients/:clientId/photos/:photoId/review — the ASSET-level decision
   * (screen 10 / prototype nav 11 "Approve → Apply" loop). Sets
   * photo_assets.review_status = decision and, when a record is already attached
   * to the asset, follows through with students.photo_status 2|3|1.
   * Works for a MATCHED **and** an UNMATCHED photo — nothing needs a student
   * record, so this is the button an unmatched tile uses.
   * (photos.controller.ts:34 `@Patch(':photoId/review')`, `@RequireScope('vendor')`
   *  → photos.service.ts:137 setReview; vendor scope re-checked in getScoped.)
   * decision: 'approved' | 'rejected' | 'pending'
   */
  reviewPhoto: (
    token: string,
    clientId: string,
    photoId: string,
    decision: 'approved' | 'rejected' | 'pending',
  ) =>
    request<{ data?: { id?: string; review_status?: string; records_updated?: number } }>(
      `/clients/${clientId}/photos/${encodeURIComponent(photoId)}/review`,
      { method: 'PATCH', headers: auth(token), json: { decision } },
    ),

  /**
   * PATCH /clients/:clientId/photos/:photoId/correct — crop / replace.
   * Bumps the asset version, keeps the original untouched (C33) and forces the
   * result back to review_status='pending' (photos.service.ts correct :162+).
   * kind: 'crop' | 'replace' | 'manual'
   */
  correctPhoto: (
    token: string,
    clientId: string,
    photoId: string,
    body: { data_base64: string; mime: string; kind: 'crop' | 'replace' | 'manual' },
  ) =>
    request<{ data?: { id?: string; version?: number; processed_url?: string; review_status?: string } }>(
      `/clients/${clientId}/photos/${encodeURIComponent(photoId)}/correct`,
      { method: 'PATCH', headers: auth(token), json: body },
    ),
};

/* ============================================================================
 * Vendor-side FORM SETTINGS (sub-vendor console screen 10 "Form settings").
 *
 * Routes verified in the NestJS controller, NOT in the prototype's api.js:
 *   backend/src/modules/clients/form-settings.controller.ts:88-110
 *     GET    /clients/:clientId/form-settings
 *     PATCH  /clients/:clientId/form-settings              body { fields: [...] }
 *     DELETE /clients/:clientId/form-settings/custom/:fieldId
 *     POST   /clients/:clientId/form-settings/reset
 *   All four are @RequireScope('vendor'); the service re-checks tenancy on the
 *   token's verified `vendor` claim (owner OR servicing, BR-004/C53) and refuses
 *   a school-side caller with 403 before any query (form-settings.service.ts:231).
 *
 * STORAGE IS REAL: every write is an upsert into `form_settings`
 * (`settings.fields.student`, UNIQUE(client_id)) — form-settings.service.ts:280.
 * The GET returns `source: 'prototype-defaults'` when the school has no saved
 * row yet; that default field set IS the prototype's 11 rows (not sample data).
 * ========================================================================== */

export type FormFieldType = 'text' | 'number' | 'date' | 'dropdown' | 'photo';

/** One row of the form-settings document (form-settings.service.ts:40). */
export interface FormSettingField {
  key: string;
  label: string;
  type: FormFieldType;
  show: boolean;
  required: boolean;
  /** Server-owned: a locked prototype row cannot be unlocked from the console. */
  locked: boolean;
  teacherEditable: boolean;
  /** Server-owned: a key that is not a prototype row is custom by definition. */
  custom: boolean;
  /** Server-owned: Aadhaar — never exposed to teachers/staff. */
  sensitive: boolean;
  hint: string | null;
  options: string[];
  order: number;
}

/**
 * What the console may send back. `locked` / `custom` / `sensitive` are
 * deliberately absent: the global ValidationPipe is
 * `forbidNonWhitelisted`, so posting them is a 400 (controller DTO, :8-15).
 */
export interface FormSettingInput {
  key: string;
  label?: string;
  type?: FormFieldType;
  show?: boolean;
  required?: boolean;
  teacherEditable?: boolean;
  options?: string[];
  order?: number;
}

export interface FormSettingsDoc {
  clientId: string;
  clientName: string | null;
  schoolCode: string | null;
  /** 'stored' = saved for this school; 'prototype-defaults' = nothing saved yet. */
  source: 'stored' | 'prototype-defaults';
  updatedAt: string | null;
  fields: FormSettingField[];
  counts: { total: number; shown: number; required: number; custom: number };
}

export const formSettingsApi = {
  /** GET /clients/:clientId/form-settings — the effective field document. */
  get: (token: string, clientId: string) =>
    request<{ data: FormSettingsDoc; meta?: { storage?: string; reason?: string } }>(
      `/clients/${clientId}/form-settings`,
      { headers: auth(token) },
    ),

  /** PATCH /clients/:clientId/form-settings — the prototype's "Save changes". */
  save: (token: string, clientId: string, fields: FormSettingInput[]) =>
    request<{ data: FormSettingsDoc; meta?: { persisted?: boolean } }>(
      `/clients/${clientId}/form-settings`,
      { method: 'PATCH', headers: auth(token), json: { fields } },
    ),

  /** DELETE /clients/:clientId/form-settings/custom/:fieldId — remove ONE custom field. */
  removeCustom: (token: string, clientId: string, fieldId: string) =>
    request<{ data: FormSettingsDoc & { removed?: { key: string; label: string } } }>(
      `/clients/${clientId}/form-settings/custom/${encodeURIComponent(fieldId)}`,
      { method: 'DELETE', headers: auth(token) },
    ),

  /** POST /clients/:clientId/form-settings/reset — the prototype's "Reset to defaults". */
  reset: (token: string, clientId: string) =>
    request<{ data: FormSettingsDoc; meta?: { persisted?: boolean; reason?: string } }>(
      `/clients/${clientId}/form-settings/reset`,
      { method: 'POST', headers: auth(token) },
    ),
};

/* ============================================================================
 * Super-admin endpoints (Wave 3). Platform-scope only; the backend enforces
 * super_admin role + platform scope server-side on every call.
 * ========================================================================== */
export const adminApi = {
  // audit/audit.controller.ts — GET /audit -> { data: AuditEntry[] }
  listAudit: (token: string, limit = 50) =>
    request<{
      data: {
        id: number;
        actor_id: string | null;
        action: string;
        target: string | null;
        tenant: string | null;
        meta: Record<string, unknown> | null;
        created_at: string;
      }[];
    }>(`/audit?limit=${limit}`, { headers: auth(token) }),

  // settings/settings.controller.ts — GET /settings/:scope -> { data: {key,value,role?}[] }
  listSettings: (token: string, scope: string) =>
    request<{ data: { key: string; value: string; role?: string | null }[] }>(
      `/settings/${scope}`,
      { headers: auth(token) },
    ),

  // settings/settings.controller.ts — PUT /settings/:scope { key, value, role? }
  putSetting: (
    token: string,
    scope: string,
    body: { key: string; value: string; role?: string },
  ) =>
    request<{ key?: string; value?: string }>(`/settings/${scope}`, {
      method: 'PUT',
      headers: auth(token),
      json: body,
    }),
};

/* ============================================================================
 * School / client portal endpoints (Wave 4). Routes map to modules/school/*
 * (school-data + school-proof), orders (client quote accept) and finance
 * (client invoices/payments). Scope is the caller's OWN school, enforced
 * server-side — a caller never names another campus (PRS C22).
 * ========================================================================== */
export const schoolApi = {
  // school/school-data.controller.ts
  overview: (token: string) =>
    request<{ data: Record<string, unknown> }>('/school/overview', {
      headers: auth(token),
    }),

  students: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/students', {
      headers: auth(token),
    }),

  createStudent: (token: string, body: Record<string, unknown>) =>
    request<{ data?: Record<string, unknown> }>('/school/students', {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  updateStudent: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ data?: Record<string, unknown> }>(`/school/students/${id}`, {
      method: 'PATCH',
      headers: auth(token),
      json: body,
    }),

  classes: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/classes', {
      headers: auth(token),
    }),

  teachers: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/teachers', {
      headers: auth(token),
    }),

  staff: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/staff', {
      headers: auth(token),
    }),

  proofs: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/proofs', {
      headers: auth(token),
    }),

  signOffProof: (token: string, proofId: string) =>
    request<{ data?: { status?: string } }>(`/school/proofs/${proofId}/sign-off`, {
      method: 'POST',
      headers: auth(token),
    }),

  notices: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/notices', {
      headers: auth(token),
    }),

  complaints: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/complaints', {
      headers: auth(token),
    }),

  updateComplaint: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ data?: Record<string, unknown> }>(`/school/complaints/${id}`, {
      method: 'PATCH',
      headers: auth(token),
      json: body,
    }),

  // finance/finance.controller.ts — client-scoped invoices + payment intent
  clientInvoices: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/client/invoices', {
      headers: auth(token),
    }),

  initiateClientPayment: (token: string, body: Record<string, unknown>) =>
    request<{ status?: string; paymentUrl?: string }>('/client/payments/initiate', {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  // orders/orders.controller.ts — client accepts the vendor's quote
  acceptQuote: (token: string, quoteId: string) =>
    request<{ data?: Record<string, unknown> }>(`/client/quotes/${quoteId}/accept`, {
      method: 'POST',
      headers: auth(token),
    }),
};

export interface Student {
  id: string;
  admission_no: string;
  full_name: string;
  roll_no?: string | null;
  photo_url?: string | null;
}

/**
 * Design payload for the ID card. Coordinates are in a fixed 1050x675 canvas
 * (CR80 landscape at high DPI) so the preview is deterministic. The console
 * renders this as absolutely-positioned divs; the backend/print pipeline uses
 * the same numbers. Tolerant of a wrapped { design: ... } envelope.
 */
export const CARD_W = 1050;
export const CARD_H = 675;

export interface FieldSpec {
  key?: string;
  label?: string;
  field: string; // which student value: full_name | roll_no | admission_no
  x: number;
  y: number;
  w?: number;
  h?: number;
  font_size?: number;
  color?: string;
}

export interface QrSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Encrypted V-card link (HMAC token) to encode in the QR. */
  data?: string | null;
}

export interface TemplatePayload {
  background?: string;
  photo: { x: number; y: number; w: number; h: number };
  fields: FieldSpec[];
  qr?: QrSpec | null;
  design?: {
    background?: string;
    photo?: { x: number; y: number; w: number; h: number };
    fields?: FieldSpec[];
    qr?: QrSpec | null;
  };
}

/** What /students/:id/card returns: the design plus the student's values. */
export interface CardPayload extends TemplatePayload {
  student?: Partial<Student>;
  photo_base64?: string | null;
  photo_mime?: string | null;
  photo_url?: string | null;
}

export interface VendorApplication {
  id: string;
  applicant_name?: string | null;
  email: string;
  phone?: string | null;
  status?: string;
  created_at?: string;
}

/* ============================================================================
 * Authentication response types (EdumID Login & Signup Spec v2).
 * The backend today returns the login payload in a flat shape
 * { accessToken, refreshToken, role, userId }; the spec §18 proposes the
 * envelope { ok, code, message, data, requestId } with data.memberships.
 * Both are tolerated here; `normalizeLogin` collapses them so screens never
 * branch on the wire format.
 * ========================================================================== */

/** One role scoped to one context (vendor / school / project / student link). */
export interface Membership {
  id: string;
  role: string;
  /** 'platform' | 'vendor' | 'school' | 'project' | 'student_link' */
  contextType: string;
  contextId?: string;
  /** Human label for the context, e.g. school name or vendor business name. */
  contextLabel?: string;
  status?: string;
}

export interface LoginResponse {
  accessToken?: string;
  refreshToken?: string;
  role?: string;
  userId?: string;
  /** Flat list from a single-context login (today's backend). */
  memberships?: Membership[];
  /** True when the server wants the §13 context selector. */
  contextRequired?: boolean;
  /** MFA challenge id — present when the account has mandatory MFA (§11/C60). */
  mfaChallenge?: string;
  /** When the account must enrol MFA before it can sign in. */
  mfaRequired?: boolean;
  /** §D-021 vendor authenticator: 'main_vendor' | 'sub_vendor' | null. */
  vendorKind?: string | null;
  /** The vendor code bound to this account (vendors.vendor_code), if any. */
  vendorCode?: string | null;
  /** Spec §18 envelope: { ok, code, message, data, requestId }. */
  ok?: boolean;
  code?: string;
  message?: string;
  requestId?: string;
  data?: {
    accessToken?: string;
    refreshToken?: string;
    role?: string;
    userId?: string;
    memberships?: Membership[];
    contextRequired?: boolean;
    mfaChallenge?: string;
    mfaRequired?: boolean;
    status?: string;
    vendorKind?: string | null;
    vendorCode?: string | null;
  };
}

/** The normalized shape every auth screen consumes. */
export interface LoginResult {
  accessToken: string;
  refreshToken?: string;
  role: string;
  userId?: string;
  memberships: Membership[];
  contextRequired: boolean;
  mfaChallenge?: string;
  mfaRequired: boolean;
  status?: string;
  /** 'main_vendor' | 'sub_vendor' | null — routes the vendor to its console. */
  vendorKind?: string | null;
  /** The vendor code bound to this account, when the account is vendor-scoped. */
  vendorCode?: string | null;
}

/** Collapse the flat / envelope login shapes into one consistent result. */
export function normalizeLogin(res: LoginResponse): LoginResult {
  const d = res.data ?? {};
  const memberships = res.memberships ?? d.memberships ?? [];
  return {
    accessToken: res.accessToken ?? d.accessToken ?? '',
    refreshToken: res.refreshToken ?? d.refreshToken,
    role: res.role ?? d.role ?? 'unknown',
    userId: res.userId ?? d.userId,
    memberships,
    contextRequired: res.contextRequired ?? d.contextRequired ?? memberships.length > 1,
    mfaChallenge: res.mfaChallenge ?? d.mfaChallenge,
    mfaRequired: res.mfaRequired ?? d.mfaRequired ?? false,
    status: d.status,
    vendorKind: res.vendorKind ?? d.vendorKind ?? null,
    vendorCode: res.vendorCode ?? d.vendorCode ?? null,
  };
}

/* ============================================================================
 * Internal Admin console — the Admin role's own scope (AD1). Unlike the Super
 * Admin surface above, the admin's authority is OWN-SCOPE (BR-004): tickets,
 * vendor applications, verifications, staff/Ps/clients, finance settlement and
 * the audit trail all re-check scope/permission server-side and the current
 * backend does not expose admin-scoped list endpoints for them, so those views
 * honestly render empty. What IS reachable today: the shared EDUM_CATALOG
 * (public/commerce source of truth) and platform settings read via
 * /settings/:scope. Everything else stays honest-empty — never mocked.
 * ========================================================================== */
export const internalAdminApi = {
  /** GET /public/catalog — EDUM_CATALOG, the shared product catalogue. */
  catalogue: (token: string) =>
    request<{
      data: {
        id: string;
        sku: string;
        name: string;
        category: string;
        slug?: string;
        line?: string;
        status?: string;
        desc?: string;
        unit?: string;
        moq?: number;
        rate?: number;
        channel_rates?: Record<string, number>;
      }[];
      total?: number;
    }>('/public/catalog', { headers: auth(token) }),

  /** GET /settings/:scope — platform settings key/values (read-only here). */
  listSettings: (token: string, scope: string) =>
    request<{ data: { key: string; value: string; role?: string | null }[] }>(
      `/settings/${scope}`,
      { headers: auth(token) },
    ),

  /** GET /admin/aggregates — platform-wide KPI counts (D-04, real DB data). */
  aggregates: (token: string) =>
    request<{
      data: {
        activeClients: number;
        totalStudents: number;
        totalVendors: number;
        ordersInProduction: number;
        openTickets: number;
        pendingVerifications: number;
        slaBreaches: number;
        totalRevenue: number;
      };
    }>('/admin/aggregates', { headers: auth(token) }),
};

/* ============================================================================
 * Staff role-switcher console (/staff) — consolidated vendor-staff seats
 * (designer / accountant / dataclerk / operator, PRS §14.13).
 *
 * The staff role is deliberately NARROW (C73 — each persona sees only its own
 * screens). Probed against the live backend with a staff token:
 *   GET /public/catalog ....... 200 (shared EDUM_CATALOG — the one live source)
 *   /settings/platform ........ 403 (Missing permission: settings.view)
 *   /reprint, /corrections .... 403 (no reprint / correction scope)
 *   /students, /invoices, /refunds, /imports, /templates, /projects, /stages,
 *   /tickets, /orders, ... .... 404 (no staff-scoped list endpoint exists yet)
 * So the persona dashboards render the shared catalogue where it is genuinely
 * relevant (designer artwork / accountant billable items) and honest "—" /
 * empty states everywhere else. NOTHING is mocked — when the backend exposes
 * staff-scoped lists these hooks are the only place to wire them.
 * ========================================================================== */
export const staffApi = {
  /** GET /public/catalog — EDUM_CATALOG, the shared product catalogue. */
  catalogue: (token: string) =>
    request<{
      data: {
        id: string;
        sku: string;
        name: string;
        category: string;
        status?: string;
        unit?: string;
        rate?: number;
      }[];
      total?: number;
    }>('/public/catalog', { headers: auth(token) }),
};

/* ============================================================================
 * Operations (operator, C45) — modules/ops/ops.controller.ts.
 * GET /ops/jobs — the assigned operator's own finishing-stage jobs (vendor
 * scope: owner_vendor_id / servicing_vendor_id; a non-operator caller is 403).
 * POST /ops/stages/:assignmentId/progress — assigned-operator only write
 * (validated in OpsService.recordStageProgress); SvV2Screen18 wires it behind
 * a confirmation and does NOT fire the success path (data-safety rule).
 * ========================================================================== */
export const opsApi = {
  operatorJobs: (token: string) =>
    request<{
      data: {
        assignmentId: string;
        orderNo: string | null;
        stage: string;
        designName: string;
        qty: number;
        status: string | null;
        deadline: string | null;
        progress: number;
      }[] | null;
      meta: { reason?: string };
    }>('/ops/jobs', { headers: auth(token) }),
  recordStageProgress: (
    token: string,
    assignmentId: string,
    body: Record<string, unknown>,
  ) =>
    request<{ id?: string; status?: string; stage?: string }>(
      `/ops/stages/${assignmentId}/progress`,
      { method: 'POST', headers: auth(token), json: body },
    ),
};

/* ============================================================================
 * Reprint & corrections — modules/reprint/reprint.controller.ts.
 * GET /reprint: school → own; vendor → own (+view-only subs); SA → all.
 * POST /reprint/:id/school-approve requires permission 'reprint.school_approve'.
 * POST /reprint/:id/resolve (approver: C38 liability + C57 price),
 * :id/bill, :id/cancel, :id/release-production, evidence, rates.
 * ========================================================================== */
export const reprintApi = {
  listReprints: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/reprint', {
      headers: auth(token),
    }),
  /** C38 report — GET /reprint/report (free replacements vs billing liability). */
  report: (token: string) =>
    request<Record<string, unknown>>('/reprint/report', {
      headers: auth(token),
    }),
  /** Student-data corrections ledger — GET /corrections (corrections.controller). */
  listCorrections: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/corrections', {
      headers: auth(token),
    }),
  /** Raise a reprint request — POST /reprint (C31, references a QC failure). */
  raiseReprint: (token: string, body: Record<string, unknown>) =>
    request<{ id?: string; status?: string }>('/reprint', {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),
  /** Raise a data-correction request — POST /corrections (D6=A). */
  raiseCorrection: (token: string, body: Record<string, unknown>) =>
    request<{ id?: string; status?: string }>('/corrections', {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),
  /** Teacher approval on a correction — POST /corrections/:id/teacher-approve (C24). */
  correctionsTeacherApprove: (token: string, id: string) =>
    request<{ status?: string }>(`/corrections/${id}/teacher-approve`, {
      method: 'POST',
      headers: auth(token),
    }),
  /** Reject a correction with reason — POST /corrections/:id/reject. */
  correctionsReject: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ status?: string }>(`/corrections/${id}/reject`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),
  rates: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/reprint/rates', {
      headers: auth(token),
    }),
  schoolApprove: (token: string, id: string) =>
    request<{ status?: string }>(`/reprint/${id}/school-approve`, {
      method: 'POST',
      headers: auth(token),
    }),
  resolve: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ status?: string }>(`/reprint/${id}/resolve`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),
  bill: (token: string, id: string) =>
    request<{ status?: string }>(`/reprint/${id}/bill`, {
      method: 'POST',
      headers: auth(token),
    }),
  cancel: (token: string, id: string) =>
    request<{ status?: string }>(`/reprint/${id}/cancel`, {
      method: 'POST',
      headers: auth(token),
    }),
  releaseProduction: (token: string, id: string) =>
    request<{ status?: string }>(`/reprint/${id}/release-production`, {
      method: 'POST',
      headers: auth(token),
    }),
  submitEvidence: (token: string, body: Record<string, unknown>) =>
    request<{ status?: string }>('/reprint/evidence', {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),
  /**
   * C9=B dedicated evidence upload — multipart `file` + `kind` to the SAME route
   * (reprint.controller `POST /reprint/evidence`, FileInterceptor('file')).
   * Returns an opaque `evidence_ref` that is sent as a plain string in the
   * create body. `request()` cannot be used here: it forces
   * `Content-Type: application/json`, which breaks multipart.
   */
  uploadEvidence: async (token: string, file: File, kind: 'reprint' | 'correction' = 'reprint') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    const res = await fetch(`${API_BASE}/reprint/evidence`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = data as ApiError;
      throw Object.assign(new Error(e.message || 'Evidence upload failed'), {
        code: e.code,
        status: res.status,
      });
    }
    return data as { data: { evidence_ref: string; kind: string; size: number; mime: string } };
  },
};

/* ============================================================================
 * Teacher console reads — modules/teacher/teacher.controller.ts.
 * Client-scoped (ScopeGuard) + permission-gated: /teacher/students needs
 * `student.view` (the teacher role holds it). Live-probed against the demo
 * teacher: /teacher/students .. 200 (roster of the teacher's own classes).
 * ========================================================================== */
export const teacherApi = {
  /** GET /teacher/students — roster in the teacher's assigned classes. */
  students: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/teacher/students', {
      headers: auth(token),
    }),
  /**
   * GET /teacher/reprint-queue — the reprint ledger for THIS teacher's own
   * classes (user_classes scope; a principal gets the school-wide list from the
   * same route). Read-only: there is no teacher approve/reject route.
   * Fields are the service's camelCase projection; `printRoute` does not exist
   * in this contract, so the console renders it as an honest em dash.
   */
  reprintQueue: (token: string) =>
    request<{ data: TeacherReprintRow[] }>('/teacher/reprint-queue', {
      headers: auth(token),
    }),
};

export type TeacherReprintRow = {
  id: string;
  orderId: string | null;
  projectId: string | null;
  originalStudentId: string | null;
  reason: string | null;
  quantity: number | null;
  status: string | null;
  requesterId: string | null;
  createdAt: string | null;
  studentName: string | null;
  studentAdmissionNo: string | null;
  classId: string | null;
  className: string | null;
  /** numeric string from `reprint_requests.total_charge`, e.g. '250.00'. */
  charge: string | null;
  billable: boolean | null;
  chargeResponsibility:
    | 'school'
    | 'edumid'
    | 'vendor'
    | 'subvendor'
    | 'logistics'
    | 'held'
    | null;
  /** `reprint_requests.routing_target` — the C38 print route for this reprint. */
  printRoute: 'vendor_self_print' | 'admin_print' | null;
};

/* ============================================================================
 * Principal (school_admin) console (/principal) — the school's own scope.
 * Ported from the approved mobile prototype principal_app_prototype.html.
 * Every method re-checks scope server-side (the rail is a VIEW control only —
 * it never grants authority). Live-probed against the demo principal:
 *   /school/overview .. 200 { schoolName, schoolCode, principalName,
 *                             academicYear, counts{students,staff,classes},
 *                             attendanceToday, pendingProofs }
 *   /school/students .. 200 (roster)   /school/classes .. 200
 *   /school/teachers .. 200            /school/staff .... 200
 *   /school/proofs .... 200 (often []) /school/complaints .. 200 (often [])
 *   /school/notices ... 200            /reprint .......... 200 (school scope)
 *   /corrections ...... 200 (school scope)
 * There is NO orders, delivery, attendance-series or transport endpoint for the
 * school_admin role yet — those screens render honest-empty (never mocked).
 * ========================================================================== */
export const principalApi = {
  /** GET /school/overview — the signed-in principal's own school snapshot. */
  overview: (token: string) =>
    request<{
      data: {
        schoolName?: string;
        schoolCode?: string;
        principalName?: string;
        academicYear?: string;
        counts?: { students?: number; staff?: number; classes?: number };
        attendanceToday?: { present?: number; total?: number; pct?: number } | null;
        pendingProofs?: number;
      };
    }>('/school/overview', { headers: auth(token) }),

  /** GET /school/students — school roster (real counts derive from this). */
  students: (token: string) =>
    request<{
      data: {
        id: string;
        admissionNo?: string;
        fullName?: string;
        rollNo?: number | string | null;
        gender?: string;
        guardian?: string;
        bloodGroup?: string;
        status?: string;
        classId?: string | null;
        className?: string | null;
      }[];
    }>('/school/students', { headers: auth(token) }),

  /** GET /school/classes. */
  classes: (token: string) =>
    request<{
      data: { id: string; name: string; classScope?: string; studentCount?: number }[];
    }>('/school/classes', { headers: auth(token) }),

  /** GET /school/teachers. */
  teachers: (token: string) =>
    request<{
      data: { id: string; fullName?: string; email?: string; phone?: string; status?: string }[];
    }>('/school/teachers', { headers: auth(token) }),

  /** GET /school/staff. */
  staff: (token: string) =>
    request<{
      data: { id: string; fullName?: string; email?: string; phone?: string; status?: string }[];
    }>('/school/staff', { headers: auth(token) }),

  /** GET /school/proofs — design-proof sign-off queue (C36). */
  proofs: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/proofs', { headers: auth(token) }),

  /** GET /school/complaints — SLA-aware complaint register (C37). */
  complaints: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/school/complaints', { headers: auth(token) }),

  /** GET /school/notices — school announcements. */
  notices: (token: string) =>
    request<{
      data: { id: string; title?: string; body?: string; createdAt?: string; readAt?: string | null }[];
    }>('/school/notices', { headers: auth(token) }),

  /** GET /reprint — reprint requests scoped to the caller's school (C25). */
  reprints: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/reprint', { headers: auth(token) }),

  /** GET /corrections — student-data correction ledger scoped to the school (D6=A). */
  corrections: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/corrections', { headers: auth(token) }),
};

/* ============================================================================
 * Bulk Upload wizard (M3) — modules/bulk-import/bulk-import.controller.ts.
 * ONE endpoint set for ALL roles (SHARED SCREEN RULE); role + campus + vendor
 * scope is enforced server-side on every call. Preview never writes; commit is
 * one transaction per batch and idempotent on the idempotency key.
 *
 * Contract (BULK_UPLOAD_CONTRACT.md):
 *   GET  /bulk-import/fields?section=&campusId=  -> { data: BulkField[] }
 *   POST /bulk-import/preview  { section, campusId|clientId, rows, mapping, options }
 *   POST /bulk-import/commit   { ..., decisions, idempotencyKey } -> { data: batch, skipped }
 *   GET  /bulk-import/batches?campusId=          -> { data: batch[] }
 *   GET  /bulk-import/skipped-report/:batchId    -> text/csv download
 * ========================================================================== */

export type BulkSection = 'student' | 'teacher' | 'staff';

/** One section field from GET /bulk-import/fields (Form Settings + synonyms). */
export interface BulkField {
  key: string;
  label: string;
  required?: boolean;
  type?: string;
  synonyms?: string[];
}

/** Per-row preview record from POST /bulk-import/preview. */
export interface BulkRowRec {
  i: number;
  row: number;
  raw: Record<string, string>;
  cleaned: Record<string, string>;
  status: 'ok' | 'fix' | 'dup' | 'err';
  notes: [string, string][];
  idDup: boolean;
}

export interface BulkOptions {
  idMode: 'auto' | 'file';
  mobileMode: 'blank' | 'skip';
}

/** POST /bulk-import/preview|commit shared body (client-side parsed rows). */
export interface BulkRequest {
  section: BulkSection;
  campusId?: string;
  clientId?: string;
  rows: Record<string, unknown>[];
  mapping: Record<string, string>;
  options: BulkOptions;
  decisions?: Record<number, 'import' | 'skip'>;
  idempotencyKey?: string;
}

export interface BulkBatch {
  id: string;
  section?: BulkSection;
  total_rows: number;
  imported_rows: number;
  skipped_rows: number;
  auto_fixed?: number;
  status?: string;
}

export interface BulkSkippedRow {
  row: number;
  name: string;
  reason: string;
}

/**
 * GET /projects — the cross-campus read that is the ONLY real source of a
 * campus (client) list for platform roles. `campus.read` is Owner + Super
 * Principal only (projects.controller.ts). Rows carry `client_id` +
 * `client_name`, which is what the Bulk Upload campus selector needs.
 */
export const projectsApi = {
  list: (token: string) =>
    request<{
      data: { id: string; client_id: string; client_name: string; name: string; status?: string }[];
    }>('/projects', { headers: auth(token) }),
};

export const bulkImportApi = {
  /** GET /bulk-import/fields — the section's field list from Form Settings. */
  fields: (token: string, section: BulkSection, campusId?: string) =>
    request<{ data: BulkField[]; formSettings?: Record<string, unknown> }>(
      `/bulk-import/fields?section=${section}${campusId ? `&campusId=${encodeURIComponent(campusId)}` : ''}`,
      { headers: auth(token) },
    ),

  /** POST /bulk-import/preview — cleaned rows + statuses + notes. NO writes. */
  preview: (token: string, body: BulkRequest) =>
    request<{ data: { clientId: string; section: BulkSection; rows: BulkRowRec[] } }>(
      '/bulk-import/preview',
      { method: 'POST', headers: auth(token), json: body },
    ),

  /** POST /bulk-import/commit — one transaction per batch, idempotent. */
  commit: (token: string, body: BulkRequest) =>
    request<{ data: BulkBatch; skipped: BulkSkippedRow[]; duplicate?: boolean }>(
      '/bulk-import/commit',
      { method: 'POST', headers: auth(token), json: body },
    ),

  /** GET /bulk-import/batches — import history (last 50). */
  batches: (token: string, campusId?: string) =>
    request<{ data: BulkBatch[] }>(
      `/bulk-import/batches${campusId ? `?campusId=${encodeURIComponent(campusId)}` : ''}`,
      { headers: auth(token) },
    ),

  /**
   * GET /bulk-import/skipped-report/:batchId — the server's CSV of skipped rows.
   * Returns raw text (the route streams text/csv, not JSON), so it bypasses the
   * JSON `request` helper and hits the same `/api/v1` base with the Bearer token.
   */
  skippedReport: async (token: string, batchId: string): Promise<string> => {
    const res = await fetch(`${API_BASE}/bulk-import/skipped-report/${batchId}`, {
      headers: auth(token),
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw Object.assign(new Error((err as ApiError).message || 'Could not load skipped report'), {
        code: (err as ApiError).code,
        status: res.status,
      });
    }
    return res.text();
  },
};

/* ============================================================================
 * Sub Vendor finance / commission / reprint / support / design / settings reads.
 *
 * Every path below is the REAL NestJS route, verified in the controller:
 *   finance        -> settlement.controller.ts (@Controller('finance')) +
 *                     docs-wallet.controller.ts (@Controller('finance'))
 *   commission     -> commission.controller.ts (@Controller('commission'))
 *   reprint        -> reprint.controller.ts (@Controller('reprint'))
 *   support        -> vendor.controller.ts (@Get('tickets'))
 *   design         -> design.controller.ts (@Controller() + 'api/designs' etc.)
 *   notifications  -> notifications.controller.ts (@Controller('notifications'))
 *   audit          -> audit.controller.ts (@Get('audit'))
 * NOTE the double prefix on designs: API_BASE is already '/api/v1', so the
 * real path is /api/v1/api/designs.
 * None of these take a vendor_id/client_id from the client: the server filters
 * by the token's own vendor claim (a foreign id is simply absent).
 * ========================================================================== */

export interface SvRate {
  id: string;
  scope: string;
  vendor_id: string | null;
  unit_price: number;
  max_price: number | null;
  set_by: string | null;
  active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface SvWalletLedgerRow {
  id: string;
  client_id: string;
  vendor_id: string | null;
  direction: string;
  source: string;
  amount: number;
  transaction_reference: string | null;
  verification_status: string;
  running_balance: number;
  created_by: string | null;
  created_at: string | null;
}

export interface SvSettlementLedger {
  id: string;
  vendor_id: string;
  period: string;
  gross_collections: string | number;
  deductions: string | number;
  net_payable: string | number;
  status: string;
  disputed_amount: string | number | null;
  updated_at: string | null;
}

export interface SvWithdrawal {
  id: string;
  vendor_id: string;
  main_vendor_id: string | null;
  requested_by: string | null;
  amount: string | number;
  min_payout_threshold: string | number | null;
  status: string;
  disputed_amount: string | number | null;
  approved_by: string | null;
  rejected_reason: string | null;
  created_at: string | null;
  decided_at: string | null;
}

export interface SvExpense {
  id: string;
  vendor_id: string;
  main_vendor_id: string | null;
  category: string;
  amount: string | number;
  exp_date: string;
  description: string | null;
  document_url: string | null;
  created_by: string | null;
  created_at: string | null;
}

export interface SvProfit {
  scope: string;
  vendor_id?: string;
  revenue: number;
  direct_costs: number;
  operating_expenses: number;
  commissions: number;
  net_profit: number;
}

export interface SvFinancialDoc {
  id: string;
  client_id: string;
  vendor_id: string | null;
  type: string;
  doc_no: string;
  issue_date: string;
  legal_issuer_name: string;
  legal_issuer_gstin: string | null;
  customer_name: string;
  customer_gstin: string | null;
  amount_excl_gst: number;
  gst_amount: number;
  total_amount: number;
  currency: string;
  references_document_id: string | null;
  status: string;
  created_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface SvCommissionRule {
  id: string;
  scope: string;
  vendor_id: string | null;
  type: string;
  rate: number;
  max_rate: number | null;
  active: boolean;
  [k: string]: unknown;
}

export interface SvSalesPerson {
  id: string;
  name: string;
  vendor_id: string | null;
  [k: string]: unknown;
}

export interface SvCommissionReport {
  scope: string;
  sales_person_earnings: {
    sales_person_id: string;
    sales_person_name: string;
    vendor_id: string;
    payable_earnings: number;
    paid_earnings: number;
    attributed_amount_excl_gst: number;
    pending_orders: number;
  }[];
  vendor_commissions: {
    vendor_id: string;
    payable: number;
    settled: number;
    attributed_amount_excl_gst: number;
  }[];
  pending_payouts: { vendor_id: string; pending_payout: number }[];
  completed_settlements: { vendor_id: string; completed_settlement: number }[];
}

export interface SvReprintReport {
  scope: string;
  customer_billing: { billable_count: number; total: number };
  free_replacements: { count: number; quantity: number };
  internal_cost_liability: { count: number; quantity: number; total: number };
  held: { count: number; quantity: number };
  vendor_reprints: { count: number; quantity: number; internal_cost_liability: number };
  lost_sub_project: { count: number; quantity: number; customer_billing_total: number };
  totals: { reprints: number; quantity: number };
  by_responsibility: { responsibility: string | null; count: number; quantity: number; total: number }[];
}

export interface SvTicket {
  id: string;
  subject: string | null;
  status: string | null;
  priority: string | null;
  client_id: string | null;
  client_name: string | null;
  created_at: string | null;
  updated_at: string | null;
  assigned_at: string | null;
  response_by: string | null;
  resolution_by: string | null;
  responded_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  reopen_count: number;
}

/**
 * GET /vendor/my-orders row — a public-catalog order placed THROUGH this vendor
 * (public_orders.vendor_id). Contract row 12; own scope only (BR-004).
 */
export interface SvPublicOrder {
  id: string;
  public_ref: string | null;
  order_id: string | null;
  project_id: string | null;
  project_name: string | null;
  client_id: string | null;
  client_name: string | null;
  amount_total: number | null;
  advance_amount: number | null;
  payment_status: string | null;
  payment_link: string | null;
  payment_ref: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface SvDesign {
  id: string;
  name: string;
  product_kind: string;
  version: number;
  design: Record<string, unknown>;
}

export interface SvNotificationPref {
  event_key: string;
  channel: string;
  enabled: boolean;
  updated_at: string | null;
}

export interface SvNotification {
  id: string;
  event_key: string;
  title: string | null;
  body: string | null;
  status: string | null;
  read_at: string | null;
  created_at: string | null;
}

export const svFinanceApi = {
  /** GET /reprint/rates — a Sub Vendor inherits its Main Vendor's rates (C57). */
  reprintRates: (token: string) =>
    request<{ data: SvRate[] }>('/reprint/rates', { headers: auth(token) }),

  /** GET /reprint/report — C38 reprint liability report, scoped. */
  reprintReport: (token: string) =>
    request<{ data: SvReprintReport }>('/reprint/report', { headers: auth(token) }),

  /** GET /finance/wallet/:clientId — C76 ledger + running balance for one client. */
  wallet: (token: string, clientId: string) =>
    request<{ data: { client_id: string; balance: number; ledger: SvWalletLedgerRow[] } }>(
      `/finance/wallet/${clientId}`,
      { headers: auth(token) },
    ),

  /** GET /finance/settlement/ledger — the caller's own settlement ledger (C77). */
  settlementLedger: (token: string) =>
    request<{ data: { scope: string; vendor_id?: string; ledgers: SvSettlementLedger[] } }>(
      '/finance/settlement/ledger',
      { headers: auth(token) },
    ),

  /** GET /finance/settlement/withdrawals — own withdrawal requests (C77). */
  settlementWithdrawals: (token: string) =>
    request<{ data: { requests: SvWithdrawal[] } }>('/finance/settlement/withdrawals', {
      headers: auth(token),
    }),

  /** POST /finance/settlement/withdrawal — request a payout (C77, pending SA). */
  requestWithdrawal: (token: string, body: { period: string; amount: number }) =>
    request<{ data: unknown }>('/finance/settlement/withdrawal', {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  /** GET /finance/expenses — ONLY this vendor + Super Admin (C83). */
  expenses: (token: string) =>
    request<{ data: { scope?: string; vendor_id?: string; expenses: SvExpense[] } }>(
      '/finance/expenses',
      { headers: auth(token) },
    ),

  /** POST /finance/expenses — record a business expense (C83, audited). */
  createExpense: (token: string, body: {
    category: string;
    amount: number;
    exp_date: string;
    description?: string;
  }) =>
    request<{ data: unknown }>('/finance/expenses', {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  /** GET /finance/profit — revenue / direct / operating / commission / net (C83). */
  profit: (token: string) =>
    request<{ data: SvProfit }>('/finance/profit', { headers: auth(token) }),

  /** GET /commission/rules — platform + own vendor rules (C71). */
  commissionRules: (token: string) =>
    request<{ data: SvCommissionRule[]; meta?: { reason?: string } }>('/commission/rules', { headers: auth(token) }),

  /** GET /commission/report — earnings, commissions, payouts, settlements (C71). */
  commissionReport: (token: string) =>
    request<{ data: SvCommissionReport; meta?: { reason?: string } }>('/commission/report', { headers: auth(token) }),

  /** GET /commission/sales-persons — vendor → own only (C72). */
  salesPersons: (token: string) =>
    request<{ data: SvSalesPerson[]; meta?: { reason?: string } }>('/commission/sales-persons', { headers: auth(token) }),

  /** GET /finance/docs — C81 documents in scope. */
  docs: (token: string) =>
    request<{ data: SvFinancialDoc[] }>('/finance/docs', { headers: auth(token) }),

  /** GET /finance/docs/:id — one document + its C81 event history. */
  doc: (token: string, id: string) =>
    request<{ data: SvFinancialDoc; events: Record<string, unknown>[] }>(`/finance/docs/${id}`, {
      headers: auth(token),
    }),

  /** GET /vendor/tickets — complaints assigned to this vendor (C37/C53). */
  tickets: (token: string) =>
    request<{ data: SvTicket[] | null; meta?: { reason?: string } }>('/vendor/tickets', {
      headers: auth(token),
    }),

  /** GET /api/designs — the real path is /api/v1/api/designs (double prefix). */
  designs: (token: string) =>
    request<{ data: SvDesign[] }>('/api/designs', { headers: auth(token) }),

  /** GET /api/change-requests — 403 for vendor_admin (design.change.list). */
  designChangeRequests: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/api/change-requests', { headers: auth(token) }),

  /** GET /api/batches — 403 for vendor_admin (design.batch.list). */
  designBatches: (token: string) =>
    request<{ data: Record<string, unknown>[] }>('/api/batches', { headers: auth(token) }),

  /** GET /notifications/preferences — the caller's own channel preferences (C55). */
  notifPrefs: (token: string) =>
    request<{ data: SvNotificationPref[] }>('/notifications/preferences', {
      headers: auth(token),
    }),

  /** GET /notifications — the caller's own in-app notifications (C55). */
  notifications: (token: string) =>
    request<{ data: { unread: number; notifications: SvNotification[] } }>('/notifications', {
      headers: auth(token),
    }),

  /** GET /audit — 403 for vendor_admin (needs report.view_scoped). */
  audit: (token: string, limit = 50) =>
    request<{ data: Record<string, unknown>[] }>(`/audit?limit=${limit}`, {
      headers: auth(token),
    }),
};
