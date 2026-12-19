import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { FormSettingsService } from './form-settings.service';

/**
 * FORM SETTINGS — the tenant's single source of truth for form fields
 * (owner ruling 2026-12-19). Imported by the modules that must read it:
 * Principal (GET/PUT /school/forms/:id), Design (instance snapshot + proof/
 * batch payload filter) and School (GET /school/students/:id/card-payload).
 */
@Module({
  imports: [DbModule],
  providers: [FormSettingsService],
  exports: [FormSettingsService],
})
export class FormsModule {}
