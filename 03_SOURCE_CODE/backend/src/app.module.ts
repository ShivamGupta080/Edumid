import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SessionConfigModule } from './config/session-config.module';
import { MfaConfigModule } from './config/mfa-config.module';
import { HealthModule } from './modules/health/health.module';
import { DbModule } from './modules/db/db.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { AuditModule } from './modules/audit/audit.module';
import { GuardsModule } from './common/guards/guards.module';
import { DataModule } from './modules/data/data.module';
import { SyncModule } from './modules/sync/sync.module';
import { PhotosModule } from './modules/photos/photos.module';
import { OrdersModule } from './modules/orders/orders.module';
import { FinanceModule } from './modules/finance/finance.module';

// Maps flat env vars into the `session.*` namespace SessionConfig reads.
// All values remain configurable (ADR-003/D-014) — no hard-coded lifetimes.
const sessionConfig = () => ({
  session: {
    accessTtlSeconds: Number(process.env.SESSION_ACCESS_TTL_SECONDS ?? 900),
    refreshTtlSeconds: Number(process.env.SESSION_REFRESH_TTL_SECONDS ?? 1209600),
    persistentLoginDaysSchool: Number(process.env.SESSION_PERSISTENT_LOGIN_DAYS_SCHOOL ?? 365),
    idleTimeoutSecondsSchool: Number(process.env.SESSION_IDLE_TIMEOUT_SECONDS_SCHOOL ?? 0),
  },
  // MFA-mandatory roles (C60) — env-driven, PRS defaults applied in MfaConfig.
  mfa: {
    mandatoryRoles: process.env.MFA_MANDATORY_ROLES ?? 'super_admin,main_vendor,vendor_admin',
  },
});

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // All session/tenant values are configurable (ADR-003/D-014).
      envFilePath: ['.env'],
      load: [sessionConfig],
    }),
    SessionConfigModule,
        MfaConfigModule,
        HealthModule,
        DbModule,
        AuthModule,
        ClientsModule,
        AuditModule,
        GuardsModule,
        DataModule,
        SyncModule,
        PhotosModule,
        OrdersModule,
        FinanceModule,
      ],
})
export class AppModule {}
