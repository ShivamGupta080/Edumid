import { Controller, Get, Req } from '@nestjs/common';
import { DriverService } from './driver.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/**
 * Driver console (driver role app) — read-only endpoints. Profile/route/GPS are
 * already served by /transport/driver/me; this completes incidents + recognition
 * cards (honest-empty until backing tables exist). Client-scoped.
 */
@Controller('driver')
export class DriverController {
  constructor(private readonly driver: DriverService) {}

  /** GET /api/driver/incidents — the driver's incident reports (honest empty). */
  @Get('incidents')
  @RequireScope('client')
  async incidents(@Req() req: any) {
    return this.driver.incidents();
  }

  /** GET /api/driver/recognition-cards — the driver's recognition cards (honest empty). */
  @Get('recognition-cards')
  @RequireScope('client')
  async recognitionCards(@Req() req: any) {
    return this.driver.recognitionCards();
  }
}
