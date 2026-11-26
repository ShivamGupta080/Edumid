import { Controller, Get } from '@nestjs/common';
import { Public } from '../../common/guards/permissions.decorator';

@Controller('health')
@Public()
export class HealthController {
  @Get()
  check(): { status: string; service: string } {
    return { status: 'ok', service: 'edumid-m1' };
  }
}
