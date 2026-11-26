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
    request<{ userId: string; status: string; accessToken: string; nextStep: string }>(
      '/auth/signup/vendor',
      { method: 'POST', json: body },
    ),
};
