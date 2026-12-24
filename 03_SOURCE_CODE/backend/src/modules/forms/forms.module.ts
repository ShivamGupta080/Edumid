import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { FormSettingsService } from './form-settings.service';
import { VendorFormSettingsController } from './vendor-form-settings.controller';
import { VendorFormSettingsService } from './vendor-form-settings.service';

/**
 * FORM SETTINGS — the tenant's single source of truth for form fields
 * (owner ruling 2026-12-19). Imported by the modules that must read it:
 * Principal (GET/PUT /school/forms/:id), Design (instance snapshot + proof/
 * batch payload filter) and School (GET /school/students/:id/card-payload).
 *
 * ALSO hosts the VENDOR-facing Form settings API (sub-vendor console screen 10,
 * GET/PATCH/DELETE/POST `/clients/:clientId/form-settings…`). That surface is
 * additive and deliberately separate (`VendorFormSettings*`, ported from the
 * EDUMID clients module) so it cannot collide with `FormSettingsService`'s
 * entity-doc design (students/teachers/staff).
 */
@Module({
  imports: [DbModule],
  controllers: [VendorFormSettingsController],
  providers: [FormSettingsService, VendorFormSettingsService],
  exports: [FormSettingsService, VendorFormSettingsService],
})
export class FormsModule {}
