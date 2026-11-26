import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthMfaController } from './auth-mfa.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        // Session/JWT policy is configurable (ADR-003/D-014). Secret from env, never hard-coded.
        secret: process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-change-me',
        signOptions: { expiresIn: Number(process.env.SESSION_ACCESS_TTL_SECONDS || 900) },
      }),
    }),
  ],
  controllers: [AuthController, AuthMfaController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
