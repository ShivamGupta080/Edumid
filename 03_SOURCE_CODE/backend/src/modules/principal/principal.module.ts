import { Module } from '@nestjs/common';
import { PrincipalController } from './principal.controller';
import { PrincipalService } from './principal.service';
import { CATALOG_DATA, loadCatalog } from '../public/catalog';
import { FormsModule } from '../forms/forms.module';

/**
 * Principal app BW1 — school/principal-scope surface:
 *   client requests + checkout order placement, attendance-alert settings and
 *   send log, school activity (audit), recognition feed, form settings.
 *
 * DB_POOL comes from the global DbModule; the catalogue is the SAME shared
 * `02_DESIGN/Web_Console/_shared/catalog.js` the public storefront serves, so a
 * school order is priced from one product list (never a second copy).
 */
@Module({
  imports: [FormsModule],
  controllers: [PrincipalController],
  providers: [
    PrincipalService,
    { provide: CATALOG_DATA, useFactory: () => loadCatalog() },
  ],
  exports: [PrincipalService],
})
export class PrincipalModule {}
