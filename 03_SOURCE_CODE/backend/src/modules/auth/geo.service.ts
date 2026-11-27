import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';

/**
 * §5.2 state → district lookup. Server-side source of truth so the District
 * dropdown is genuinely "Filtered by State" (never a client-side list).
 */
@Injectable()
export class GeoService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async states(): Promise<string[]> {
    const res = await this.pool.query(
      'SELECT DISTINCT state FROM geo_locations ORDER BY state ASC',
    );
    return res.rows.map((r) => r.state);
  }

  async districts(state: string): Promise<string[]> {
    const res = await this.pool.query(
      'SELECT district FROM geo_locations WHERE state = $1 ORDER BY district ASC',
      [state],
    );
    return res.rows.map((r) => r.district);
  }
}
