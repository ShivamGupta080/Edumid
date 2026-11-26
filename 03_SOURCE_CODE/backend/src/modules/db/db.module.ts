import { Global, Module } from '@nestjs/common';
import { Pool } from 'pg';

export const DB_POOL = Symbol('DB_POOL');

/**
 * Shared Postgres pool. The ScopeGuard sets per-request GUCs (app.vendor_id /
 * app.is_platform) on a dedicated client when enforcing RLS (second line).
 */
@Global()
@Module({
  providers: [
    {
      provide: DB_POOL,
      useFactory: () =>
        new Pool({
          connectionString: process.env.DATABASE_URL,
          max: 10,
        }),
    },
  ],
  exports: [DB_POOL],
})
export class DbModule {}
