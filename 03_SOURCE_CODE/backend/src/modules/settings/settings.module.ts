import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

/**
 * Custom settings (C23 role builder / per-tenant config). Key-value settings
 * namespaced by scope: platform | vendor | client | role, editable only by
 * admins of that scope (server-enforced via PermissionsGuard + AbacGuard).
 * RLS (settings_tenant_scope) is the second line for vendor/client scopes.
 */
@Module({
  controllers: [SettingsController],
  providers: [SettingsService],
})
export class SettingsModule {}
