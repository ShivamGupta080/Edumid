import { Body, Controller, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { OrdersService, CreateQuoteDto, QcDto } from './orders.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/** M5 — quote-accept → print-order-confirm → production-release → print-start (§3.7). */
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('projects/:projectId/quotes')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async createQuote(@Req() req: any, @Param('projectId') projectId: string, @Body() dto: CreateQuoteDto) {
    return this.orders.createQuote(req.user, projectId, dto);
  }

  @Post('quotes/:quoteId/accept')
  @RequireScope('vendor')
  async acceptQuote(@Req() req: any, @Param('quoteId') quoteId: string) {
    return this.orders.acceptQuote(req.user, quoteId, req);
  }

  /**
   * PRS §15.3 (Principal) — POST /api/client/quotes/:id/accept. The school
   * accepts a quote (locks pricing), scoped to the caller's own school.
   */
  @Post('client/quotes/:quoteId/accept')
  @RequireScope('client')
  async acceptQuoteForClient(@Req() req: any, @Param('quoteId') quoteId: string) {
    return this.orders.acceptQuoteForClient(req.user, quoteId, req);
  }

  @Post('projects/:projectId/print-orders')
  @RequireScope('vendor')
  async confirmOrder(@Req() req: any, @Param('projectId') projectId: string, @Body() body: { quote_id: string }) {
    return this.orders.confirmPrintOrder(req.user, projectId, body.quote_id, req);
  }

  @Post('print-orders/:orderId/release')
  @RequireScope('vendor')
  async release(@Req() req: any, @Param('orderId') orderId: string) {
    return this.orders.releaseProduction(req.user, orderId, req);
  }

  @Post('production-jobs/:jobId/start-printing')
  @RequireScope('vendor')
  async startPrinting(@Req() req: any, @Param('jobId') jobId: string) {
    return this.orders.startPrinting(req.user, jobId, req);
  }

  @Post('production-jobs/:jobId/qc')
  @RequireScope('vendor')
  async recordQc(@Req() req: any, @Param('jobId') jobId: string, @Body() dto: QcDto) {
    return this.orders.recordQc(req.user, jobId, dto);
  }
}
