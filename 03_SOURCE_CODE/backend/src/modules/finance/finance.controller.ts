import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { FinanceService, IssueInvoiceDto, ConfirmPaymentDto } from './finance.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/** M6 — invoices + server-verified payments (C8/C81/C87). Tenant-scoped. */
@Controller()
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Post('clients/:clientId/invoices')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async issue(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: IssueInvoiceDto) {
    return this.finance.issueInvoice(req.user, clientId, dto);
  }

  @Get('clients/:clientId/invoices')
  @RequireScope('vendor')
  async list(@Req() req: any, @Param('clientId') clientId: string) {
    return this.finance.list(req.user, clientId);
  }

  @Post('invoices/:invoiceId/confirm-payment')
  @RequireScope('vendor')
  async confirmPayment(@Req() req: any, @Param('invoiceId') invoiceId: string, @Body() dto: ConfirmPaymentDto) {
    return this.finance.confirmPayment(req.user, invoiceId, dto);
  }
}
