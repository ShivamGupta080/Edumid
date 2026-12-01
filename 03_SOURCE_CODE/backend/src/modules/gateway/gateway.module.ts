import { Module } from '@nestjs/common';
import { RazorpayGateway } from './razorpay.gateway';

/**
 * Outbound gateway integrations (Razorpay). PaymentsConfigModule is @Global,
 * so RazorpayGateway only needs to be provided once here and exported for the
 * finance + public modules that create payment links/orders (C87).
 */
@Module({
  providers: [RazorpayGateway],
  exports: [RazorpayGateway],
})
export class GatewayModule {}
