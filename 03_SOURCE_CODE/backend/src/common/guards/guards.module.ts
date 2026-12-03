import { Module, Global } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthGuard } from './auth.guard';
import { PermissionsGuard } from './permissions.guard';
import { ScopeGuard } from './scope.guard';
import { AbacModule } from '../abac/abac.module';
import { AbacGuard } from '../abac/abac.guard';
import { DbClientReleaseInterceptor } from '../interceptors/db-client-release.interceptor';
import { jwtAccessSecret } from '../config/app-secrets';

/**
 * Composes the security guard chain on EVERY route (defense in depth):
 *   AuthGuard (authenticate) → PermissionsGuard (permission key / RBAC)
 *   → ScopeGuard (tenant) → AbacGuard (attributes: campus / class / delegation).
 * DbClientReleaseInterceptor frees the scoped RLS client after each request.
 */
@Global()
@Module({
  imports: [
    AbacModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: jwtAccessSecret(),
      }),
    }),
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: ScopeGuard },
    { provide: APP_GUARD, useClass: AbacGuard },
    { provide: APP_INTERCEPTOR, useClass: DbClientReleaseInterceptor },
  ],
})
export class GuardsModule {}
