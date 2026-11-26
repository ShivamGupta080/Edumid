import { Body, Controller, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';
import { VendorSignUpDto } from './dto/signup.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * Vendor applicant sign-up (PRS §13.1–13.2). Returns 201 with a pending
   * status + restricted token (MR-3). Role is resolved server-side; any `role`
   * in the body is rejected by ValidationPipe (forbidNonWhitelisted).
   */
  @Post('signup/vendor')
  @HttpCode(HttpStatus.CREATED)
  async signUpVendor(@Body() dto: VendorSignUpDto) {
    const result = await this.auth.signUpVendor(dto);
    const accessToken = await this.auth.issueRestrictedToken(result.userId);
    return {
      userId: result.userId,
      status: result.status,
      accessToken, // restricted: no data access until approved (MR-3)
      nextStep: 'verify_otp_and_email',
    };
  }
}
