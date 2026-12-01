import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { SettlementService } from './settlement.service';
import {
  AdjustmentDto,
  ClosePeriodDto,
  CreateExpenseDto,
  DecideWithdrawalDto,
  ProfitQuery,
  RequestWithdrawalDto,
  SettlementQuery,
} from './settlement.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Vendor Settlement + Vendor Expenses + Period Closing (PRS §3.10/§3.11
 * C77/C83/C85, reports C80/C84).
 *
 * MIXED-ACTOR ROUTE — NO scope decorator (C51 commission precedent): these routes
 * are called by Super Admin (platform), Main Vendor AND Sub Vendor. Vendor tokens
 * carry `client: null`, so ScopeGuard's `@RequireScope('client')` would 403 them.
 * ALL tenant isolation and authority is enforced SERVER-SIDE in SettlementService
 * on the VERIFIED token role/claims — a body/query vendor_id or client_id is
 * NEVER trusted for scoping.
 *
 * Route → actor contract (C77/C83/C85):
 *  • GET  /finance/settlement/ledger          vendor → own ledger; Super Admin → platform.
 *  • POST /finance/settlement/withdrawal      Main/Sub Vendor requests a withdrawal (C77).
 *  • GET  /finance/settlement/withdrawals     vendor → own; Super Admin → all.
 *  • POST /finance/settlement/:id/decide      Super Admin approves / rejects / holds (C77).
 *  • POST /finance/expenses                   Main/Sub Vendor records an expense (C83).
 *  • GET  /finance/expenses                   ONLY that vendor + Super Admin (C83) — a Main
 *                                             Vendor NEVER sees a Sub Vendor's internal expenses.
 *  • POST /finance/periods/:period/close      C85 scope: Super Admin (platform), Main Vendor
 *                                             (own), Sub Vendor (own, IF its Main Vendor enables).
 *  • POST /finance/periods/:period/adjust     C85 adjustment entry (append-only, audited).
 *  • GET  /finance/periods/:period/reconcile  C85 reconciliation report (unmatched flags).
 *  • GET  /finance/profit                     C83 profit report (revenue/direct/operating/
 *                                             commissions/net profit, scoped).
 */
@Controller('finance')
export class SettlementController {
  constructor(private readonly settlement: SettlementService) {}

  /** GET /finance/settlement/ledger — caller's ledger or platform (C77). */
  @Get('settlement/ledger')
  async ledger(@Req() req: any, @Query() query: SettlementQuery) {
    return this.settlement.ledger(req.user as AuthedUser, query);
  }

  /** POST /finance/settlement/withdrawal — request a withdrawal (C77). */
  @Post('settlement/withdrawal')
  @HttpCode(HttpStatus.CREATED)
  async requestWithdrawal(@Req() req: any, @Body() dto: RequestWithdrawalDto) {
    return this.settlement.requestWithdrawal(req.user as AuthedUser, dto);
  }

  /** GET /finance/settlement/withdrawals — pending/approved/paid/history (C77). */
  @Get('settlement/withdrawals')
  async withdrawals(@Req() req: any, @Query() query: SettlementQuery) {
    return this.settlement.withdrawals(req.user as AuthedUser, query);
  }

  /** POST /finance/settlement/:id/decide — Super Admin approves/rejects/holds (C77). */
  @Post('settlement/:id/decide')
  @HttpCode(HttpStatus.OK)
  async decide(@Req() req: any, @Param('id') id: string, @Body() dto: DecideWithdrawalDto) {
    return this.settlement.decideWithdrawal(req.user as AuthedUser, id, dto);
  }

  /** POST /finance/expenses — record a business expense (C83). */
  @Post('expenses')
  @HttpCode(HttpStatus.CREATED)
  async createExpense(@Req() req: any, @Body() dto: CreateExpenseDto) {
    return this.settlement.createExpense(req.user as AuthedUser, dto);
  }

  /** GET /finance/expenses — ONLY that vendor + Super Admin (C83/C84). */
  @Get('expenses')
  async listExpenses(@Req() req: any, @Query() query: SettlementQuery) {
    return this.settlement.listExpenses(req.user as AuthedUser, query);
  }

  /** POST /finance/periods/:period/close — close a period (C85). */
  @Post('periods/:period/close')
  @HttpCode(HttpStatus.OK)
  async close(@Req() req: any, @Param('period') period: string, @Body() dto: ClosePeriodDto) {
    return this.settlement.closePeriod(req.user as AuthedUser, period, dto);
  }

  /** POST /finance/periods/:period/adjust — adjustment entry, append-only (C85). */
  @Post('periods/:period/adjust')
  @HttpCode(HttpStatus.CREATED)
  async adjust(@Req() req: any, @Param('period') period: string, @Body() dto: AdjustmentDto) {
    return this.settlement.adjustPeriod(req.user as AuthedUser, period, dto);
  }

  /** GET /finance/periods/:period/reconcile — reconciliation report (C85). */
  @Get('periods/:period/reconcile')
  async reconcile(@Req() req: any, @Param('period') period: string, @Query() query: SettlementQuery) {
    return this.settlement.reconcile(req.user as AuthedUser, period, query);
  }

  /** GET /finance/profit — C83 profit report, scoped. */
  @Get('profit')
  async profit(@Req() req: any, @Query() query: ProfitQuery) {
    return this.settlement.profit(req.user as AuthedUser, query);
  }
}
