import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { SessionConfigModule } from './config/session-config.module';
import { MfaConfigModule } from './config/mfa-config.module';
import { PaymentsConfigModule } from './config/payments-config.module';
import { FlowsConfigModule } from './config/flows-config.module';
import { HealthModule } from './modules/health/health.module';
import { DbModule } from './modules/db/db.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { AuditModule } from './modules/audit/audit.module';
import { GuardsModule } from './common/guards/guards.module';
import { DataModule } from './modules/data/data.module';
import { SyncModule } from './modules/sync/sync.module';
import { PhotosModule } from './modules/photos/photos.module';
import { OrdersModule } from './modules/orders/orders.module';
import { FinanceModule } from './modules/finance/finance.module';
import { CardsModule } from './modules/cards/cards.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { SettingsModule } from './modules/settings/settings.module';
import { SchoolModule } from './modules/school/school.module';
import { CardEventsModule } from './modules/school/card-events.module';
import { BulkImportModule } from './modules/bulk-import/bulk-import.module';
import { CommerceModule } from './modules/commerce/commerce.module';
import { StudentIdentityModule } from './modules/student-identity/student-identity.module';
import { StudentModule } from './modules/student/student.module';
import { TeacherModule } from './modules/teacher/teacher.module';
import { ParentModule } from './modules/parent/parent.module';
import { DriverModule } from './modules/driver/driver.module';
import { StaffModule } from './modules/staff/staff.module';
import { AdminModule } from './modules/admin/admin.module';
import { DesignModule } from './modules/design/design.module';
import { QueueModule } from './modules/queue/queue.module';
import { ComplaintsModule } from './modules/complaints/complaints.module';
import { TransportModule } from './modules/transport/transport.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { CommissionModule } from './modules/commission/commission.module';
import { SettlementModule } from './modules/finance/settlement.module';
import { ReprintModule } from './modules/reprint/reprint.module';
import { CorrectionsModule } from './modules/corrections/corrections.module';
import { PublicModule } from './modules/public/public.module';
import { OpsModule } from './modules/ops/ops.module';
import { DocsWalletModule } from './modules/docs-wallet/docs-wallet.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { VendorModule } from './modules/vendor/vendor.module';
import { PrincipalModule } from './modules/principal/principal.module';
import { PushModule } from './modules/push/push.module';
import { FormsModule } from './modules/forms/forms.module';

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
  // Gateway webhook secrets (C87) — env-driven, NO hard-coded fallback.
  razorpay: {
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
    // Outbound (RAZORPAY_ENABLED/KEYS) is env-driven: real payment links /
    // orders are created ONLY when enabled AND both keys are set; otherwise
    // the flows keep their current placeholder/manual behaviour.
    enabled: process.env.RAZORPAY_ENABLED === 'true',
    keyId: process.env.RAZORPAY_KEY_ID ?? '',
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
    baseUrl: process.env.RAZORPAY_BASE_URL ?? 'https://api.razorpay.com/v1',
  },
  // OTP + abuse-throttle policy (§6.1/§14.1) — env-driven, PRS defaults in FlowsConfig.
  flows: {
    otpExpiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES ?? 5),
    otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS ?? 5),
    otpCooldownLadder: process.env.OTP_COOLDOWN_LADDER ?? '30,60,120,300',
    otpSendPerHour: Number(process.env.OTP_SEND_PER_HOUR ?? 5),
    otpSendPerDay: Number(process.env.OTP_SEND_PER_DAY ?? 10),
    otpSendPerIpHour: Number(process.env.OTP_SEND_PER_IP_HOUR ?? 20),
    loginFailsPerWindow: Number(process.env.LOGIN_FAILS_PER_WINDOW ?? 5),
    loginWindowMinutes: Number(process.env.LOGIN_WINDOW_MINUTES ?? 15),
    loginSoftLockMinutes: Number(process.env.LOGIN_SOFT_LOCK_MINUTES ?? 15),
    vendorCodePerIpHour: Number(process.env.VENDOR_CODE_PER_IP_HOUR ?? 10),
    trackingPerAppHour: Number(process.env.TRACKING_PER_APP_HOUR ?? 5),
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
        PaymentsConfigModule,
        FlowsConfigModule,
        HealthModule,
        DbModule,
        AuthModule,
        ClientsModule,
        ProjectsModule,
        AuditModule,
        GuardsModule,
        DataModule,
        SyncModule,
        PhotosModule,
        OrdersModule,
        FinanceModule,
        CardsModule,
        DeliveryModule,
        SettingsModule,
        SchoolModule,
        CardEventsModule,
        CommerceModule,
        BulkImportModule,
        StudentIdentityModule,
        StudentModule,
        TeacherModule,
        ParentModule,
        DriverModule,
        StaffModule,
        AdminModule,
        DesignModule,
        QueueModule,
        ComplaintsModule,
        TransportModule,
        AttendanceModule,
        TasksModule,
        CommissionModule,
        SettlementModule,
        ReprintModule,
        CorrectionsModule,
        PublicModule,
        OpsModule,
        DocsWalletModule,
        NotificationsModule,
        VendorModule,
        PrincipalModule,
        PushModule,
        FormsModule,
      ],
  controllers: [AppController],
})
export class AppModule {}
