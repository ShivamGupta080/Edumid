import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'edumid:isPublic';
/** Marks a route as public (no bearer token required) — health, login, sign-up. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const PERMISSION_KEY = 'edumid:permission';
export const SCOPE_KEY = 'edumid:scope';

/**
 * Require a permission key before the handler touches data.
 * Checked server-side by PermissionsGuard (never frontend-only).
 */
export const RequirePermission = (key: string) => SetMetadata(PERMISSION_KEY, key);

/**
 * Declare which tenant column scopes this route: 'vendor' (owner_vendor_id)
 * or 'client' (client_id). ScopeGuard filters queries + sets RLS GUCs.
 */
export const RequireScope = (kind: 'vendor' | 'client' | 'platform') =>
  SetMetadata(SCOPE_KEY, kind);
