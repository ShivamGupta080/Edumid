import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { CardsService, BatchCardsDto } from './cards.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/** M2/M4 — ID-card generation + template provisioning (OPTION A). Tenant-scoped. */
@Controller()
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Get('clients/:clientId/template')
  @RequireScope('vendor')
  async getTemplate(@Req() req: any, @Param('clientId') clientId: string) {
    return this.cards.getTemplate(req.user, clientId);
  }

  @Post('clients/:clientId/students/:studentId/card')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async buildCard(@Req() req: any, @Param('clientId') clientId: string, @Param('studentId') studentId: string) {
    return this.cards.buildCard(req.user, clientId, studentId);
  }

  @Post('clients/:clientId/students/cards/batch')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async buildBatch(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: BatchCardsDto) {
    return this.cards.buildBatch(req.user, clientId, dto);
  }
}
