import { Global, Module } from '@nestjs/common';
import { PaymentsConfig } from './payments.config';

/** Global so every module (finance, …) can inject PaymentsConfig. */
@Global()
@Module({
  providers: [PaymentsConfig],
  exports: [PaymentsConfig],
})
export class PaymentsConfigModule {}
