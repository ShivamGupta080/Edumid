import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { ParentService } from './parent.service';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { VerifyWardDto } from './parent.dto';
import { ParentTicketDto } from './parent-ticket.dto';

/**
 * Parent console (parent role app) — read-only endpoints. All routes are
 * client-scoped (ScopeGuard) and bound to the caller's own school + wards
 * (resolved by phone match). Real-or-honest-empty per section.
 */
@Controller('parent')
export class ParentController {
  constructor(private readonly parent: ParentService) {}

  /** GET /api/parent/profile — the parent's own account. */
  @Get('profile')
  @RequireScope('client')
  async profile(@Req() req: any) {
    return this.parent.profile(req.user);
  }

  /** GET /api/parent/wards/:id/profile — the child's own record (ward-scoped). */
  @Get('wards/:id/profile')
  @RequireScope('client')
  async wardProfile(@Req() req: any, @Param('id') id: string) {
    return this.parent.wardProfile(req.user, id);
  }

  /**
   /** GET /api/parent/wards/:id/card-payload — the child's ID-card payload (same
    * shape as GET /school/students/:id/card-payload, incl. the selected design).
    * Only the caller's OWN ward resolves; another family's child is 404.
    */
   @Get('wards/:id/card-payload')
   @RequireScope('client')
   async wardCardPayload(@Req() req: any, @Param('id') id: string) {
     return this.parent.wardCardPayload(req.user, id);
   }

   /**
    * POST /api/parent/verify — the parent CONFIRMS the ward's data (Verify
    * screen "Approve details" / "Confirm information"). Records who/when/what
    * in parent_verifications + a `parent_verified` card_events row. Only the
    * caller's OWN ward resolves; another family's child is 404.
    */
   @Post('verify')
   @HttpCode(HttpStatus.CREATED)
   @RequireScope('client')
   async verify(@Req() req: any, @Body() dto: VerifyWardDto) {
     return this.parent.verifyWard(req.user, dto);
   }

   /** GET /api/parent/wards/:id/verification — the ward's current verification state. */
   @Get('wards/:id/verification')
   @RequireScope('client')
   async wardVerification(@Req() req: any, @Param('id') id: string) {
     return this.parent.wardVerification(req.user, id);
   }

  /** GET /api/parent/transport — the parent's OWN children's bus (safeguard 3). */
  @Get('transport')
  @RequireScope('client')
  async transport(@Req() req: any) {
    return this.parent.transport(req.user);
  }

  /** GET /api/parent/proofs — the parent's wards' proofs. */
  @Get('proofs')
  @RequireScope('client')
  async proofs(@Req() req: any) {
    return this.parent.proofs(req.user);
  }

  /** GET /api/parent/attendance — the parent's wards' attendance. */
  @Get('attendance')
  @RequireScope('client')
  async attendance(@Req() req: any, @Query('limit') limit?: string) {
    return this.parent.attendance(req.user, Number(limit) || 60);
  }

  /** GET /api/parent/calendar — honest empty (no calendar table). */
  @Get('calendar')
  @RequireScope('client')
  async calendar() {
    return this.parent.calendar();
  }

  /** GET /api/parent/notices — the school's notices. */
  @Get('notices')
  @RequireScope('client')
  async notices(@Req() req: any) {
    return this.parent.notices(req.user);
  }

  /** GET /api/parent/id-card-status — wards' photo/card availability. */
  @Get('id-card-status')
  @RequireScope('client')
  async idCardStatus(@Req() req: any) {
    return this.parent.idCardStatus(req.user);
  }

  /** GET /api/parent/corrections — wards' correction requests. */
  @Get('corrections')
  @RequireScope('client')
  async corrections(@Req() req: any) {
    return this.parent.corrections(req.user);
  }

  /** GET /api/parent/fees — honest empty (no parent-fees table). */
  @Get('fees')
  @RequireScope('client')
  async fees() {
    return this.parent.fees();
  }

  /** GET /api/parent/social-cards — honest empty (no social-cards table). */
  @Get('social-cards')
  @RequireScope('client')
  async socialCards() {
    return this.parent.socialCards();
  }

  /** GET /api/parent/tickets — the caller's OWN raised tickets, newest first. */
  @Get('tickets')
  @RequireScope('client')
  async tickets(@Req() req: any) {
    return this.parent.tickets(req.user);
  }

  /**
   * POST /api/parent/tickets — file a ticket for the caller's OWN record.
   * Body: { subject (required, max 200), detail? (max 2000),
   * priority? ('low'|'normal'|'high') }
   */
  @Post('tickets')
  @HttpCode(201)
  @RequireScope('client')
  async fileTicket(@Req() req: any, @Body() dto: ParentTicketDto) {
    return this.parent.fileTicket(req.user, dto);
  }
}
