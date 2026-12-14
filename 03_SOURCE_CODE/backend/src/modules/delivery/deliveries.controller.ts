import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Req } from '@nestjs/common';
import { DeliveriesService, DispatchDto, MarkReadyDto, ReceiptDto, TrackingDto } from './deliveries.service';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';

/**
 * #6 — Dispatch & delivery endpoints (C46/C26/C10).
 * Permission gates come from the §9 matrix (already seeded): dispatch.mark_ready
 * (PM), dispatch.record_courier (PM/staff), receipt.confirm (Principal),
 * distribution.confirm (Teacher).
 */
@Controller('orders')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesService) {}

  /** C46 step 1: PM verifies QC + packed qty + docs → Ready for Dispatch. */
  @Post(':orderId/ready-for-dispatch')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission('dispatch.mark_ready')
  @RequireScope('vendor')
  async markReady(@Req() req: any, @Param('orderId') orderId: string, @Body() dto: MarkReadyDto) {
    return this.deliveries.markReadyForDispatch(req.user, orderId, dto, req);
  }

  /** C46 step 2: dispatch staff record courier/tracking/date/parcel/qty. */
  @Post(':orderId/dispatch')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission('dispatch.record_courier')
  @RequireScope('vendor')
  async dispatch(@Req() req: any, @Param('orderId') orderId: string, @Body() dto: DispatchDto) {
    return this.deliveries.dispatch(req.user, orderId, dto, req);
  }

  @Get(':orderId/shipments')
  @RequireScope('vendor')
  async list(@Req() req: any, @Param('orderId') orderId: string) {
    return this.deliveries.listShipments(req.user, orderId);
  }

  /** C26: dispatch staff / vendor updates tracking. */
  @Patch('shipments/:shipmentId/tracking')
  @RequirePermission('dispatch.record_courier')
  @RequireScope('vendor')
  async tracking(@Req() req: any, @Param('shipmentId') shipmentId: string, @Body() dto: TrackingDto) {
    return this.deliveries.updateTracking(req.user, shipmentId, dto, req);
  }

  /** C26: multi-level receipt acknowledgement (vendor/principal/teacher).
   *  Authorized PER ACTION in the service (item 2): receipt confirmation
   *  (confirm_full/confirm_partial/report_issue) → Principal/Super Principal/
   *  Owner ONLY; distribution (distribute) → Teacher + school authority. The
   *  single `distribution.confirm` decorator was WRONG for receipt confirmation
   *  (Teacher holds it) — the service gate is the authoritative separation. */
  @Post('shipments/:shipmentId/receipt')
  @HttpCode(HttpStatus.CREATED)
  async receipt(@Req() req: any, @Param('shipmentId') shipmentId: string, @Body() dto: ReceiptDto) {
    return this.deliveries.confirmReceipt(req.user, shipmentId, dto, req);
  }
}
