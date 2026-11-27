import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { DeliveriesController } from './deliveries.controller';
import { DeliveriesService } from './deliveries.service';
import { ShiprocketGateway } from './shiprocket.gateway';

@Module({
  imports: [DbModule],
  controllers: [DeliveriesController],
  providers: [DeliveriesService, ShiprocketGateway],
})
export class DeliveryModule {}
