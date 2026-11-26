import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './permissions.decorator';

export interface AuthedUser {
  sub: string;
  role: string;
  vendor: string | null;
  client: string | null;
}

/**
 * Authenticates the Bearer token and resolves role + tenant from the VERIFIED
 * token (never from headers/client body). Attaches req.user. Rejects restricted
 * (pending) tokens on data routes — MR-3.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const header = req.headers['authorization'] as string | undefined;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Missing bearer token' });
    }
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(header.slice('Bearer '.length));
    } catch {
      throw new UnauthorizedException({ code: 'BAD_TOKEN', message: 'Invalid or expired token' });
    }
    if (payload?.scope === 'restricted' || payload?.account_status === 'pending') {
      // Pending accounts have no data access (MR-3).
      throw new UnauthorizedException({ code: 'PENDING', message: 'Account pending verification/approval' });
    }
    req.user = {
      sub: payload.sub,
      role: payload.role,
      vendor: payload.vendor ?? null,
      client: payload.client ?? null,
    } as AuthedUser;
    return true;
  }
}
