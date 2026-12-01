import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { CommissionService } from './commission.service';
import {
  AttributeOrderDto,
  CommissionReportQuery,
  ComputeCommissionDto,
  CreateSalesPersonDto,
  SetCommissionRuleDto,
} from './commission.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Commission + Sales Person (PRS §3.11 C71/C72, reports C84).
 *
 * MIXED-ACTOR ROUTE — NO scope decorator (C51 tasks.module precedent): these
 * routes are called by Super Admin (platform), Main Vendor AND Sub Vendor. Vendor
 * tokens carry `client: null`, so ScopeGuard's `@RequireScope('client')` would
 * 403 them and break C71/C72's mandate that vendors configure and see their own
 * commission data. ALL tenant isolation and authority is therefore enforced
 * SERVER-SIDE in CommissionService on the VERIFIED token role/claims — a
 * body/query client_id or vendor_id is never trusted.
 *
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) is
 * composed globally in GuardsModule; every route still requires a bearer token.
 *
 * Route → actor contract (C71/C72):
 *  • POST /commission/rules                      Super Admin (platform + any vendor);
 *                                                vendor (own org, within platform max).
 *  • GET  /commission/rules                      Super Admin (all active); vendor (platform + own).
 *  • POST /commission/sales-persons              Main/Sub Vendor registers own person.
 *  • GET  /commission/sales-persons              vendor → own; Super Admin → all.
 *  • POST /commission/orders/:orderId/attribution vendor (own person) / Super Admin.
 *  • POST /commission/orders/:orderId/compute    vendor (own person) / Super Admin.
 *  • GET  /commission/report                     vendor → own; Super Admin → platform.
 */
@Controller('commission')
export class CommissionController {
  constructor(private readonly commission: CommissionService) {}

  /** POST /commission/rules — set a platform or vendor commission rule (C71). */
  @Post('rules')
  @HttpCode(HttpStatus.CREATED)
  async setRule(@Req() req: any, @Body() dto: SetCommissionRuleDto) {
    return this.commission.setRule(req.user as AuthedUser, dto);
  }

  /** GET /commission/rules — active rules within the caller's scope (C71). */
  @Get('rules')
  async listRules(@Req() req: any) {
    return this.commission.listRules(req.user as AuthedUser);
  }

  /** POST /commission/sales-persons — register a Sales Person (C72). */
  @Post('sales-persons')
  @HttpCode(HttpStatus.CREATED)
  async createSalesPerson(@Req() req: any, @Body() dto: CreateSalesPersonDto) {
    return this.commission.createSalesPerson(req.user as AuthedUser, dto);
  }

  /** GET /commission/sales-persons — vendor → own; Super Admin → all (C72). */
  @Get('sales-persons')
  async listSalesPersons(@Req() req: any) {
    return this.commission.listSalesPersons(req.user as AuthedUser);
  }

  /** POST /commission/orders/:orderId/attribution — attribute an order (C72). */
  @Post('orders/:orderId/attribution')
  @HttpCode(HttpStatus.CREATED)
  async attribute(@Req() req: any, @Param('orderId') orderId: string, @Body() dto: AttributeOrderDto) {
    return this.commission.attributeOrder(req.user as AuthedUser, orderId, dto);
  }

  /** POST /commission/orders/:orderId/compute — compute commission (C71). */
  @Post('orders/:orderId/compute')
  @HttpCode(HttpStatus.OK)
  async compute(
    @Req() req: any,
    @Param('orderId') orderId: string,
    @Body() dto: ComputeCommissionDto,
  ) {
    return this.commission.computeOrderCommission(req.user as AuthedUser, orderId, dto);
  }

  /** GET /commission/report — earnings, commissions, payouts, settlements (C71/C84). */
  @Get('report')
  async report(@Req() req: any, @Query() query: CommissionReportQuery) {
    return this.commission.report(req.user as AuthedUser, query);
  }
}
