import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { Public } from '../../common/guards/permissions.decorator';
import { PublicService } from './public.service';
import { CheckoutDto } from './public.dto';
import { PublicRateLimitGuard, RateLimit } from './rate-limit.guard';

/**
 * PUBLIC commerce surface — PRS §20.2 / §16.
 *
 * This is explicitly a PUBLIC API: NO auth guard, NO @RequireScope / permission
 * key (the global AuthGuard is bypassed via @Public(); PermissionsGuard and
 * ScopeGuard no-op because no scope/permission metadata is declared). The only
 * protection is rate limiting (rate-limit.guard.ts) + strict DTO validation
 * (global ValidationPipe). Routes: /api/v1/public/...
 */
@Controller('public')
@Public()
@UseGuards(PublicRateLimitGuard)
export class PublicController {
  constructor(private readonly svc: PublicService) {}

  /** GET /public/catalog — the single source of truth EDUM_CATALOG. */
  @Get('catalog')
  @RateLimit({ max: 120, windowMs: 60_000 })
  catalog() {
    return this.svc.catalog();
  }

  /** GET /public/product/:id — one catalogue item (rate, specs, variants). */
  @Get('product/:id')
  @RateLimit({ max: 120, windowMs: 60_000 })
  product(@Param('id') id: string) {
    return this.svc.product(id);
  }

  /**
   * POST /public/checkout — real checkout. Routes to the Default Main Vendor
   * (C67), issues the advance link (C82), and records an INITIATED payment —
   * never Successful without a server-verified gateway webhook (C87).
   */
  @Post('checkout')
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ max: 10, windowMs: 60_000 }) // money action — tight limit
  checkout(@Body() dto: CheckoutDto) {
    return this.svc.checkout(dto);
  }

  /** GET /public/track/:publicRef — public tracking by opaque token. */
  @Get('track/:publicRef')
  @RateLimit({ max: 60, windowMs: 60_000 })
  track(@Param('publicRef') publicRef: string) {
    return this.svc.track(publicRef);
  }
}
