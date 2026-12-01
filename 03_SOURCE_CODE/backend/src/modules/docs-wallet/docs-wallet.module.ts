import { Module } from '@nestjs/common';
import { DocsWalletController } from './docs-wallet.controller';
import { DocsWalletService } from './docs-wallet.service';

/**
 * Financial Documents + Refunds + Client Wallet (PRS §3.11 C81, §3.10 C70/C76).
 * Tenant isolation / authority is enforced inside DocsWalletService (C51 tasks +
 * commission + reprint precedent — mixed Super Admin + Main/Sub Vendor +
 * vendor-staff + school-side actors, so no scope decorator is used). NOT
 * registered in app.module: the caller wires DocsWalletModule into AppModule when
 * the docs-wallet feature is switched on.
 */
@Module({
  controllers: [DocsWalletController],
  providers: [DocsWalletService],
})
export class DocsWalletModule {}
