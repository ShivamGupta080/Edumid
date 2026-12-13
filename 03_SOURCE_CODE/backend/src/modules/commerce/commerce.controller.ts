import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { CommerceService } from './commerce.service';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Client-scoped commerce reads for SCHOOL roles (Principal). These fill the M3
 * commerce screens' list endpoints: Orders, Quotes/Requests, Delivery, Formset.
 * Invoices (/client/invoices), Reprints (/reprint), Products (/public/catalog),
 * Notifications (/notifications) are served by their own modules.
 */
@Controller()
export class CommerceController {
  constructor(private readonly commerce: CommerceService) {}

  /** GET /client/orders — the caller's OWN school print orders. */
  @Get('client/orders')
  @RequireScope('client')
  async orders(@Req() req: any) {
    return this.commerce.orders(req.user as AuthedUser);
  }

  /** GET /client/quotes — the caller's OWN school quotes. */
  @Get('client/quotes')
  @RequireScope('client')
  async quotes(@Req() req: any) {
    return this.commerce.quotes(req.user as AuthedUser);
  }

  /** GET /client/shipments — the caller's OWN school deliveries. */
  @Get('client/shipments')
  @RequireScope('client')
  async shipments(@Req() req: any) {
    return this.commerce.shipments(req.user as AuthedUser);
  }

  /** GET /forms — the caller's OWN school form definitions. */
  @Get('forms')
  @RequireScope('client')
  async forms(@Req() req: any) {
    return this.commerce.forms(req.user as AuthedUser);
  }

  /** POST /forms — upsert the caller's OWN school form settings (PRS 14.3). */
  @Post('forms')
  @RequireScope('client')
  async saveForms(@Req() req: any, @Body() body: { settings?: unknown }) {
    return this.commerce.saveForms(req.user as AuthedUser, body?.settings);
  }
}
