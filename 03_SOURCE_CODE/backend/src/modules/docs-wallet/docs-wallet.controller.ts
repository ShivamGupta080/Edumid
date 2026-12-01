import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { DocsWalletService } from './docs-wallet.service';
import {
  ApproveRefundDto,
  IssueDocumentDto,
  IssueTaxInvoiceDto,
  ListDocumentsQuery,
  ProcessRefundDto,
  RequestRefundDto,
  SetWalletPolicyDto,
  WalletCheckDto,
  WalletDeductDto,
  WalletLedgerQuery,
  WalletTopupDto,
} from './docs-wallet.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Financial Documents + Refunds + Client Wallet (PRS §3.11 C81, §3.10 C70/C76).
 *
 * MIXED-ACTOR ROUTES — NO scope decorator (C51 tasks/commission/reprint
 * precedent): these routes are called by Super Admin (platform), Main Vendor,
 * Sub Vendor, vendor staff AND school-side (client) callers. Vendor tokens carry
 * `client: null` and school tokens carry `vendor: null`, so ScopeGuard's
 * `@RequireScope('client'|'vendor')` would 403 one side or the other. ALL tenant
 * isolation and authority is therefore enforced SERVER-SIDE in DocsWalletService
 * on the VERIFIED token role/claims — a body/query client_id or vendor_id is
 * never trusted for scoping.
 *
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) is composed
 * globally in GuardsModule; every route still requires a bearer token.
 *
 * Route → actor contract (C81/C70/C76):
 *  • POST /finance/docs                 issue a C81 document (seller issues it; a
 *                                       tax_invoice is NEVER issued here — C81).
 *  • POST /finance/docs/tax-invoice     the ONLY tax-invoice path (seller-of-record, C78/C86).
 *  • GET  /finance/docs                 client → own; vendor → own (+view-only subs); SA → all.
 *  • GET  /finance/docs/:id             detail + C81 event history.
 *  • POST /finance/refunds              request a refund (C70 reasons; Sub Vendor routes to Main).
 *  • POST /finance/refunds/:id/approve  C70 authority: SA any amount; Main Vendor its direct
 *                                       clients within limits; Accountant never their own.
 *  • POST /finance/refunds/:id/process  Accountant prepares/processes an APPROVED refund;
 *                                       online refunds need gateway verification (C70/C87).
 *  • POST /finance/wallet/policy        SA (platform) / Main Vendor (client limits within it).
 *  • POST /finance/wallet/topup         C76 top-up (online / manual / advance / excess).
 *  • POST /finance/wallet/deduct        C76 approved order/invoice deduction.
 *  • POST /finance/wallet/check         C76 production gate: order amount vs balance + credit.
 *  • GET  /finance/wallet/:clientId     ledger + running balance (scoped, C76).
 */
@Controller('finance')
export class DocsWalletController {
  constructor(private readonly docsWallet: DocsWalletService) {}

  // ─── C81 documents ───

  /** POST /finance/docs — issue a C81 document (tax_invoice blocked here, C81). */
  @Post('docs')
  @HttpCode(HttpStatus.CREATED)
  async issueDocument(@Req() req: any, @Body() dto: IssueDocumentDto) {
    return this.docsWallet.issueDocument(req.user as AuthedUser, dto);
  }

  /** POST /finance/docs/tax-invoice — the ONLY tax-invoice path (C78/C81/C86). */
  @Post('docs/tax-invoice')
  @HttpCode(HttpStatus.CREATED)
  async issueTaxInvoice(@Req() req: any, @Body() dto: IssueTaxInvoiceDto) {
    return this.docsWallet.issueTaxInvoice(req.user as AuthedUser, dto);
  }

  /** GET /finance/docs — scoped list (client own; vendor own + view-only subs; SA all). */
  @Get('docs')
  async listDocuments(@Req() req: any, @Query() query: ListDocumentsQuery) {
    return this.docsWallet.listDocuments(req.user as AuthedUser, query);
  }

  /** GET /finance/docs/:id — detail + C81 event history. */
  @Get('docs/:id')
  async getDocument(@Req() req: any, @Param('id') id: string) {
    return this.docsWallet.getDocument(req.user as AuthedUser, id);
  }

  // ─── C70 refunds ───

  /** POST /finance/refunds — request a refund (C70 reasons; Sub Vendor routes to Main). */
  @Post('refunds')
  @HttpCode(HttpStatus.CREATED)
  async requestRefund(@Req() req: any, @Body() dto: RequestRefundDto) {
    return this.docsWallet.requestRefund(req.user as AuthedUser, dto);
  }

  /** POST /finance/refunds/:id/approve — C70 authority (SA any; Main within limits; never own). */
  @Post('refunds/:id/approve')
  @HttpCode(HttpStatus.OK)
  async approveRefund(@Req() req: any, @Param('id') id: string, @Body() dto: ApproveRefundDto) {
    return this.docsWallet.approveRefund(req.user as AuthedUser, id, dto);
  }

  /** POST /finance/refunds/:id/process — Accountant processes an APPROVED refund (C70). */
  @Post('refunds/:id/process')
  @HttpCode(HttpStatus.OK)
  async processRefund(@Req() req: any, @Param('id') id: string, @Body() dto: ProcessRefundDto) {
    return this.docsWallet.processRefund(req.user as AuthedUser, id, dto);
  }

  // ─── C76 wallet ───

  /** POST /finance/wallet/policy — SA platform policy; Main Vendor client limits within it. */
  @Post('wallet/policy')
  @HttpCode(HttpStatus.CREATED)
  async setWalletPolicy(@Req() req: any, @Body() dto: SetWalletPolicyDto) {
    return this.docsWallet.setWalletPolicy(req.user as AuthedUser, dto);
  }

  /** POST /finance/wallet/topup — C76 top-up (online / manual / advance / excess). */
  @Post('wallet/topup')
  @HttpCode(HttpStatus.CREATED)
  async walletTopup(@Req() req: any, @Body() dto: WalletTopupDto) {
    return this.docsWallet.walletTopup(req.user as AuthedUser, dto);
  }

  /** POST /finance/wallet/deduct — C76 approved order/invoice deduction. */
  @Post('wallet/deduct')
  @HttpCode(HttpStatus.CREATED)
  async walletDeduct(@Req() req: any, @Body() dto: WalletDeductDto) {
    return this.docsWallet.walletDeduct(req.user as AuthedUser, dto);
  }

  /** POST /finance/wallet/check — C76 production gate: amount vs balance + permitted credit. */
  @Post('wallet/check')
  @HttpCode(HttpStatus.OK)
  async checkWallet(@Req() req: any, @Body() dto: WalletCheckDto) {
    return this.docsWallet.checkWallet(req.user as AuthedUser, dto);
  }

  /** GET /finance/wallet/:clientId — ledger + running balance (scoped, C76). */
  @Get('wallet/:clientId')
  async walletLedger(@Req() req: any, @Param('clientId') clientId: string, @Query() query: WalletLedgerQuery) {
    return this.docsWallet.walletLedger(req.user as AuthedUser, clientId, query);
  }
}
