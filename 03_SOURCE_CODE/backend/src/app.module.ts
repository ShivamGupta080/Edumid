import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SessionConfig } from './config/session.config';
import { HealthModule } from './modules/health/health.module';
import { DbModule } from './modules/db/db.module';
import { AuthModule } from './modules/auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // All session/tenant values are configurable (ADR-003/D-014).
      envFilePath: ['.env'],
    }),
    HealthModule,
    DbModule,
    AuthModule,
  ],
  providers: [SessionConfig],
  exports: [SessionConfig],
})
export class AppModule {}
