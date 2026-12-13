import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthMfaController } from './auth-mfa.controller';
import { AuthFlowsController } from './auth-flows.controller';
import { SchoolSignupController } from './school-signup.controller';
import { AuthService } from './auth.service';
import { FlowsService } from './flows.service';
import { OtpService } from './otp.service';
import { GeoService } from './geo.service';
import { jwtAccessSecret } from '../../common/config/app-secrets';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        // Session/JWT policy is configurable (ADR-003/D-014). Secret from env, never hard-coded.
        secret: jwtAccessSecret(),
        signOptions: { expiresIn: Number(process.env.SESSION_ACCESS_TTL_SECONDS || 900) },
      }),
    }),
  ],
  controllers: [AuthController, AuthFlowsController, AuthMfaController, SchoolSignupController],
  providers: [AuthService, FlowsService, OtpService, GeoService],
  exports: [AuthService, FlowsService, OtpService, GeoService],
})
export class AuthModule {}
