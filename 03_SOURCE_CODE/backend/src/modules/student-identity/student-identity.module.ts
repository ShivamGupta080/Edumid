import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { CardsModule } from '../cards/cards.module';
import { StudentIdentityController } from './student-identity.controller';
import { StudentIdentityService } from './student-identity.service';

/**
 * Student identity (PRS §15.3 "Student ID" + §15.4) — read-only digital ID,
 * watermarked PDF, vCard and the PUBLIC QR/share verification endpoint.
 */
@Module({
  imports: [DbModule, CardsModule],
  controllers: [StudentIdentityController],
  providers: [StudentIdentityService],
})
export class StudentIdentityModule {}
