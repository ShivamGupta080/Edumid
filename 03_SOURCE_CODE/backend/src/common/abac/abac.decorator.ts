import { SetMetadata } from '@nestjs/common';

export const ABAC_KEY = 'edumid:abac';

/**
 * ABAC route requirements — evaluated by AbacGuard AFTER RBAC (permission key)
 * and tenant scope. Attributes are resolved from server relationships.
 *
 *   campus: require the caller to be able to access the target campus
 *           (target resolved from :id / body.client_id, or caller's own campus).
 *   delegated: require an ACTIVE delegation for the named authority (C88/C89).
 *              Delegable authorities: proof.approve | attendance.override |
 *              complaint.close | delivery.coordinate.
 */
export interface AbacRequirement {
  campus?: boolean;
  delegated?: string;
}

/** Attach ABAC requirements to a route (chained via PermissionsGuard/ScopeGuard). */
export const Abac = (req: AbacRequirement) => SetMetadata(ABAC_KEY, req);
