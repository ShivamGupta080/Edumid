import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FlowsConfig } from './flows.config';

/** Global so every module (auth, vendor-code, tracking, …) can inject FlowsConfig. */
@Global()
@Module({
  providers: [FlowsConfig],
  exports: [FlowsConfig],
})
export class FlowsConfigModule {}
