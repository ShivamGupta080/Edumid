import { Global, Module } from '@nestjs/common';
import { SessionConfig } from './session.config';

/** Global so every module (auth, guards, …) can inject SessionConfig. */
@Global()
@Module({
  providers: [SessionConfig],
  exports: [SessionConfig],
})
export class SessionConfigModule {}
