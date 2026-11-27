import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { FinanceService, IssueInvoiceDto, InitiatePaymentDto } from './finance.service';
import { Public, RequireScope } from '../../common/guards/permissions.decorator';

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

  /**
   * Record server-side payment INTENT (status 'pending'). This is the ONLY
   * vendor-facing payment step — it never sets 'successful'. The gateway
   * webhook (below) is the sole authority for Successful (C87/BR-090).
   */
  @Post('invoices/:invoiceId/initiate-payment')
  @RequireScope('vendor')
  async initiatePayment(@Req() req: any, @Param('invoiceId') invoiceId: string, @Body() dto: InitiatePaymentDto) {
    return this.finance.initiatePayment(req.user, invoiceId, dto);
  }

  /**
   * Razorpay webhook — PUBLIC (called by the gateway, not a logged-in user).
   * Signature verified over the RAW body with the server-held secret
   * (RAZORPAY_WEBHOOK_SECRET). No vendor/client can reach this to mark a
   * payment successful; the signature + amount/currency checks gate it (C87).
   */
  @Post('finance/webhooks/razorpay')
  @Public()
  @HttpCode(HttpStatus.OK)
  async razorpayWebhook(@Req() req: any) {
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    return this.finance.handleRazorpayWebhook(req.rawBody as Buffer, signature);
  }
}
