import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Driver console read endpoints (driver role app).
 *
 * The driver's profile, route, vehicle and live GPS are already served by
 * GET /transport/driver/me (transport module, real `transport_drivers` +
 * `driver_locations`). This module completes the remaining driver-app sections.
 * Incidents and recognition cards have NO backing table yet → honest empty
 * (`meta.available:false`), matching the real-or-honest-empty principle.
 */
@Injectable()
export class DriverService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * GET /api/driver/incidents — the driver's incident reports. No incidents
   * table exists yet → honest empty.
   */
  async incidents() {
    return { data: [], meta: { available: false, reason: 'no-driver-incidents-table' } };
  }

  /**
   * GET /api/driver/recognition-cards — the driver's recognition cards. No
   * backing table yet → honest empty.
   */
  async recognitionCards() {
    return { data: [], meta: { available: false, reason: 'no-recognition-cards-table' } };
  }
}
