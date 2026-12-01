import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { GatewayModule } from '../gateway/gateway.module';
import { PublicController } from './public.controller';
import { PublicService } from './public.service';
import { CATALOG_DATA, loadCatalog } from './catalog';
import { PublicRateLimitGuard } from './rate-limit.guard';

/**
 * Public commerce module (Catalogue / Checkout / Track — C67, C79, C82, C87).
 *
 * NOT registered in app.module — the caller imports it (per task). It reuses the
 * global DbModule for the DB_POOL and loads the shared catalogue as the single
 * source of truth. The catalogue file is read at module init; if it is missing
 * the module fails loudly rather than serving a stale second copy.
 * GatewayModule provides the Razorpay outbound client for the checkout link.
 */
@Module({
  imports: [DbModule, GatewayModule],
  controllers: [PublicController],
  providers: [
    PublicService,
    PublicRateLimitGuard,
    { provide: CATALOG_DATA, useFactory: () => loadCatalog() },
  ],
})
export class PublicModule {}
