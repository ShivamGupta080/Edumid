import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SessionConfig } from './config/session.config';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // All session/tenant values are configurable (ADR-003/D-014).
      envFilePath: ['.env'],
    }),
    HealthModule,
  ],
  providers: [SessionConfig],
  exports: [SessionConfig],
})
export class AppModule {}
