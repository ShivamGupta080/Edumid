import { Global, Module } from '@nestjs/common';
import { MfaConfig } from './mfa.config';

/** Global so every module (auth, guards, …) can inject MfaConfig. */
@Global()
@Module({
  providers: [MfaConfig],
  exports: [MfaConfig],
})
export class MfaConfigModule {}
