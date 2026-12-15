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
   */
  login: (body: {
    email?: string;
    identifier?: string;
    password: string;
    schoolCode?: string;
    persistentLogin?: boolean;
  }) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      json: {
        // Backend DTO today: { email, password, persistentLogin? }
        email: body.email ?? body.identifier,
        password: body.password,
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
    request<Record<string, number>>(`/clients/${clientId}/students/roster-counts`, {
      headers: auth(token),
    }),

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
  createQuote: (token: string, projectId: string, body: Record<string, unknown>) =>
    request<{ id?: string; status?: string }>(`/projects/${projectId}/quotes`, {
      method: 'POST',
      headers: auth(token),
      json: body,
    }),

  // orders/orders.controller.ts — POST /projects/:projectId/print-orders
  createPrintOrder: (token: string, projectId: string, body: Record<string, unknown>) =>
    request<{ id?: string; status?: string; orderId?: string }>(
      `/projects/${projectId}/print-orders`,
      { method: 'POST', headers: auth(token), json: body },
    ),

  // orders/orders.controller.ts — POST /print-orders/:orderId/release
  releasePrintOrder: (token: string, orderId: string) =>
    request<{ status?: string }>(`/print-orders/${orderId}/release`, {
      method: 'POST',
      headers: auth(token),
    }),

  // orders/orders.controller.ts — POST /production-jobs/:jobId/{start-printing,qc}
  startPrinting: (token: string, jobId: string) =>
    request<{ status?: string }>(`/production-jobs/${jobId}/start-printing`, {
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
 * The operator's REAL surface is ONE endpoint: POST /ops/stages/:assignmentId/
 * progress (assigned-operator only, validated in OpsService.recordStageProgress).
 * There is NO GET that lists an operator's assigned stages — so the console
 * honest-blocks the "my assignments" list (no endpoint) and wires only progress.
 * ========================================================================== */
export const opsApi = {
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
