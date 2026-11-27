import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AbacService } from './abac.service';
import { ABAC_KEY, AbacRequirement } from './abac.decorator';
import { AuthedUser } from '../guards/auth.guard';

/**
 * ABAC enforcement (attribute-based), run AFTER AuthGuard → PermissionsGuard →
 * ScopeGuard. Where PermissionsGuard answers "does this ROLE have this permission
 * key?" and ScopeGuard answers "is this tenant the caller's own?", AbacGuard
 * answers "given this user's ATTRIBUTES (campus set, class assignment, delegation),
 * may they act on the specific target?".
 *
 *   campus:    caller must be able to reach the target campus (server-resolved).
 *   delegated: caller must hold an ACTIVE delegation of the named authority.
 *
 * Deny-before-touch: cross-campus or undelegated access throws 403 with a
 * specific code; an unauthorized collection returns EMPTY (never another
 * tenant's rows) per the empty-not-leak rule.
 */
@Injectable()
export class AbacGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly abac: AbacService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const requirement = this.reflector.getAllAndOverride<AbacRequirement | undefined>(
      ABAC_KEY, [ctx.getHandler(), ctx.getClass()],
    );
    if (!requirement) return true;

    const user = req.user as AuthedUser | undefined;
    if (!user) throw new ForbiddenException({ code: 'NO_USER', message: 'Not authenticated' });

    // Resolve the target campus from the route (param id / clientId, or an
    // explicit body.client_id / query.client_id). Falls back to caller's own campus.
    const targetCampus =
      (req.body?.client_id as string | undefined) ??
      (req.query?.client_id as string | undefined) ??
      (req.params?.clientId as string | undefined) ??
      (req.params?.client_id as string | undefined) ??
      (req.params?.id as string | undefined) ??
      user.client ??
      null;

    if (requirement.campus && targetCampus) {
      const ok = await this.abac.canAccessCampus(user, targetCampus);
      if (!ok) {
        throw new ForbiddenException({
          code: 'NOT_IN_CAMPUS_SCOPE',
          message: 'Campus outside your assigned scope',
        });
      }
    }

    if (requirement.delegated) {
      // A delegated authority is required only for roles that do NOT hold it
      // natively. Principal (school_admin) and super_principal hold proof
      // sign-off natively (RBAC + §9); platform roles bypass. VP / Coordinator
      // must present an ACTIVE, campus-matching delegation from the Principal
      // (C88/C89). Every delegated action is audited downstream.
      const NATIVE = new Set(['super_admin', 'admin', 'school_admin', 'super_principal']);
      if (!NATIVE.has(user.role)) {
        const ok = await this.abac.hasDelegation(user.sub, requirement.delegated, targetCampus);
        if (!ok) {
          throw new ForbiddenException({
            code: 'NOT_DELEGATED',
            message: `Requires delegation: ${requirement.delegated}`,
          });
        }
      }
    }

    return true;
  }
}
