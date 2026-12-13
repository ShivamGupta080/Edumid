import { Controller, Get } from '@nestjs/common';
import { Public } from './common/guards/permissions.decorator';

/** Root route under the global prefix (api/v1) — so GET /api/v1 is not a 404.
 *  Lets a browser / health probe confirm the service is up without guessing
 *  an endpoint path. Real functionality is at /api/v1/* (auth, school, ...). */
@Controller()
export class AppController {
  @Get()
  @Public()
  root() {
    return {
      status: 'ok',
      service: 'edumid-m1',
      base: '/api/v1',
      health: '/api/v1/health',
      login: '/api/v1/auth/login',
      docs: '/api/v1/public/catalog',
    };
  }
}
