import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/**
 * Lightweight rate limiting for the PUBLIC surface.
 *
 * NOTE: @nestjs/throttler is NOT installed in this backend (checked package.json
 * + app.module.ts — no ThrottlerModule). Adding the dependency would modify an
 * existing file, which this task forbids (create ONLY new files), so the public
 * module ships its own minimal in-process per-IP sliding-window limiter instead.
 * It is deliberately simple and single-node; swap for @nestjs/throttler or a
 * Redis-backed limiter before multi-node deployment (documented limitation).
 *
 * Usage:
 *   @RateLimit({ max: 60, windowMs: 60_000 })  // 60 req / minute per IP
 */
export const RATE_LIMIT_KEY = 'edumid:publicRateLimit';

export interface RateLimitSpec {
  max: number;
  windowMs: number;
}

export const RateLimit = (spec: RateLimitSpec) => SetMetadata(RATE_LIMIT_KEY, spec);

const MAX_BUCKETS = 10_000; // hard cap on distinct IP buckets (memory bound)

@Injectable()
export class PublicRateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, number[]>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const spec = this.reflector.getAllAndOverride<RateLimitSpec | undefined>(RATE_LIMIT_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!spec) return true;

    const req = ctx.switchToHttp().getRequest();
    const ip = (req?.ip ?? req?.socket?.remoteAddress ?? 'unknown').toString();
    const now = Date.now();
    // Bucket key = IP + method + route PATTERN (not the full URL, so
    // /product/123 and /product/456 share one bucket). Scoping by route makes
    // each @RateLimit cap independently enforced: a burst on GET /catalog
    // (max 120) no longer starves POST /checkout (max 10) — the money action
    // keeps its own tight bucket. Fixes RATE_LIMIT_SHARED_BUCKET (M8 report).
    const routePath = req?.route?.path ?? req?.originalUrl ?? 'unknown';
    const key = `${ip}:${req?.method ?? '?'}:${routePath}`;

    // Sliding window: keep only timestamps inside the window.
    const hits = (this.buckets.get(key) ?? []).filter((t) => now - t < spec.windowMs);
    if (hits.length >= spec.max) {
      throw new HttpException({ code: 'RATE_LIMITED', message: 'Too many requests' }, HttpStatus.TOO_MANY_REQUESTS);
    }
    hits.push(now);
    this.buckets.set(key, hits);

    // Opportunistic cleanup so the map never grows unbounded.
    if (this.buckets.size > MAX_BUCKETS) {
      for (const [k, arr] of this.buckets) {
        const live = arr.filter((t) => now - t < spec.windowMs);
        if (live.length === 0) this.buckets.delete(k);
        else this.buckets.set(k, live);
      }
    }
    return true;
  }
}
