import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { StudentIdentityService } from './student-identity.service';
import { Public, RequireScope } from '../../common/guards/permissions.decorator';

/** Light in-memory rate limit for the PUBLIC verification endpoint (§15.4). */
const VERIFY_WINDOW_MS = 60_000;
const VERIFY_MAX_PER_WINDOW = 60;
const verifyHits = new Map<string, { count: number; windowStart: number }>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const e = verifyHits.get(key);
  if (!e || now - e.windowStart > VERIFY_WINDOW_MS) {
    verifyHits.set(key, { count: 1, windowStart: now });
    return false;
  }
  e.count += 1;
  return e.count > VERIFY_MAX_PER_WINDOW;
}

/**
 * Student identity (PRS §15.3/§15.4) — read-only digital ID + public verify.
 * Authenticated routes are client-scoped (ScopeGuard) and resolve the student
 * strictly within the caller's own school. /verify-card/:token is PUBLIC.
 */
@Controller()
export class StudentIdentityController {
  constructor(private readonly identity: StudentIdentityService) {}

  /** GET /api/student/id-card — render-ready digital ID + verification token. */
  @Get('student/id-card')
  @RequireScope('client')
  async idCard(@Req() req: any, @Query('student_id') studentId?: string) {
    return this.identity.getIdCard(req.user, studentId);
  }

  /** GET /api/student/id-card/pdf — watermarked "Digital Copy" PDF. */
  @Get('student/id-card/pdf')
  @RequireScope('client')
  @Header('Content-Type', 'application/pdf')
  async idCardPdf(@Req() req: any, @Query('student_id') studentId?: string): Promise<StreamableFile> {
    const { pdf, filename } = await this.identity.getIdCardPdf(req.user, studentId);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `inline; filename="${filename}"`,
    });
  }

  /** GET /api/id-cards/class-pdf?class_id= — proof-reading PDF of ONE class. */
  @Get('id-cards/class-pdf')
  @RequireScope('client')
  @Header('Content-Type', 'application/pdf')
  async idCardClassPdf(@Req() req: any, @Query('class_id') classId: string): Promise<StreamableFile> {
    const { pdf, filename } = await this.identity.getClassIdCardPdf(req.user, classId);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `inline; filename="${filename}"`,
    });
  }

  /** GET /api/id-cards/classes-pdf — proof-reading PDF of ALL classes (class-wise). */
  @Get('id-cards/classes-pdf')
  @RequireScope('client')
  @Header('Content-Type', 'application/pdf')
  async idCardClassesPdf(@Req() req: any): Promise<StreamableFile> {
    const { pdf, filename } = await this.identity.getAllClassesIdCardPdf(req.user);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `inline; filename="${filename}"`,
    });
  }

  /** GET /api/parent/wards — a parent's wards, resolved by phone (real ids). */
  @Get('parent/wards')
  @RequireScope('client')
  async parentWards(@Req() req: any) {
    return this.identity.getParentWards(req.user);
  }

  /** GET /api/student/vcard — .vcf download (C28: no parent phone/address/DOB). */
  @Get('student/vcard')
  @RequireScope('client')
  @Header('Content-Type', 'text/vcard; charset=utf-8')
  async vcard(@Req() req: any, @Query('student_id') studentId?: string): Promise<StreamableFile> {
    const { vcard, filename } = await this.identity.getVcard(req.user, studentId);
    return new StreamableFile(Buffer.from(vcard, 'utf8'), {
      type: 'text/vcard; charset=utf-8',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  /**
   * GET /api/verify-card/:token — PUBLIC, read-only QR/share verification.
   * Rate-limited; returns only the approved public projection. Invalid or
   * expired token → 401.
   */
  @Get('verify-card/:token')
  @Public() // called by the gateway/QR scanner, not a logged-in user (§15.4)
  @HttpCode(HttpStatus.OK)
  async verifyCard(@Req() req: any, @Param('token') token: string) {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
      || req.ip || 'unknown';
    if (rateLimited(`${ip}`)) {
      throw new NotFoundException({ code: 'RATE_LIMITED', message: 'Too many verification requests' });
    }
    const result = await this.identity.verifyCard(token);
    if (!result) throw new UnauthorizedException({ code: 'INVALID_CARD_TOKEN', message: 'Verification link is invalid or expired' });
    return result;
  }

  /**
   * GET /api/identity/vcard/:token — PUBLIC, read-only V-card for a scanned QR.
   * Returns the form-settings-allowed fields (same as the printed card) +
   * school branding for the person the token identifies. Rate-limited.
   */
  @Get('identity/vcard/:token')
  @Public() // scanned QR page, not a logged-in user (§15.4)
  @HttpCode(HttpStatus.OK)
  async identityVcard(
    @Req() req: any,
    @Param('token') token: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
      || req.ip || 'unknown';
    if (rateLimited(`vcard:${ip}`)) {
      throw new NotFoundException({ code: 'RATE_LIMITED', message: 'Too many verification requests' });
    }
    // A browser opening the shared URL gets a rendered card PAGE; an API client
    // (app/scanner) still gets the JSON data contract.
    const wantsHtml = String(req.headers['accept'] ?? '').includes('text/html');
    if (wantsHtml) {
      const baseUrl = `${req.protocol || 'https'}://${req.get('host')}`;
      const page = await this.identity.publicVcardPage(token, baseUrl);
      res.type('text/html').send(page);
      return;
    }
    const result = await this.identity.getPublicVcard(token);
    if (!result) throw new UnauthorizedException({ code: 'INVALID_CARD_TOKEN', message: 'Verification link is invalid or expired' });
    return result;
  }

  /**
   * GET /public/parent-profile/:token — BW3 item 3, PUBLIC read-only parent
   * profile (the tracker's "Editable Parent Profile Link"). Same signed-token
   * mechanism as the vCard QR link; rate-limited; invalid/expired/revoked → 401.
   */
  @Get('public/parent-profile/:token')
  @Public()
  @HttpCode(HttpStatus.OK)
  async parentProfile(@Req() req: any, @Param('token') token: string) {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
      || req.ip || 'unknown';
    if (rateLimited(`pp:${ip}`)) {
      throw new NotFoundException({ code: 'RATE_LIMITED', message: 'Too many requests' });
    }
    const result = await this.identity.getPublicParentProfile(token);
    if (!result) throw new UnauthorizedException({ code: 'INVALID_CARD_TOKEN', message: 'This parent profile link is invalid or expired' });
    return result;
  }

  /**
   * GET /api/identity/my-vcard — the CALLER's own digital V-card. Client-scoped:
   * mints a fresh card token for the logged-in user (student OR staff), returns
   * the person's live data + the school's selected design + the encrypted URL.
   */
  @Get('identity/my-vcard')
  @RequireScope('client')
  async myVcard(@Req() req: any) {
    return this.identity.getMyVcard(req.user);
  }

  /**
   * POST /api/identity/vcard/:token/revoke — blacklist a printed card's QR link.
   * Client-scoped: the caller may only revoke tokens belonging to their own
   * school. A revoked link returns 401 on the public verify/vcard endpoints.
   * Idempotent — revoking an already-revoked token is a no-op success.
   */
  @Post('identity/vcard/:token/revoke')
  @RequireScope('client')
  @HttpCode(HttpStatus.OK)
  async revokeVcard(@Req() req: any, @Param('token') token: string) {
    const ok = await this.identity.revokeCardToken(req.user, token);
    if (!ok) throw new UnauthorizedException({ code: 'INVALID_CARD_TOKEN', message: 'Token is invalid, expired, or belongs to another school' });
    return { revoked: true };
  }
}
