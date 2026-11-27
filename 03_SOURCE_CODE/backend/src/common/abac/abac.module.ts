import { Module, Global } from '@nestjs/common';
import { AbacService } from './abac.service';
import { AbacGuard } from './abac.guard';

/**
 * ABAC (attribute-based) layer. AbacService resolves campus/class/delegation
 * attributes from server relationships; AbacGuard enforces per-route ABAC
 * requirements AFTER the RBAC + tenant-scope guards. Registered globally so the
 * guard is part of the default chain and AbacService is injectable anywhere.
 */
@Global()
@Module({
  providers: [AbacService, AbacGuard],
  exports: [AbacService],
})
export class AbacModule {}
