import { Module } from '@nestjs/common';
import { SchoolProofController, SchoolProofService } from './school-proof.controller';
import { SchoolDataController } from './school-data.controller';
import { SchoolDataService } from './school-data.service';

/** School-side operations (proof sign-off) gated by RBAC + ABAC delegation. */
@Module({
  controllers: [SchoolProofController, SchoolDataController],
  providers: [SchoolProofService, SchoolDataService],
})
export class SchoolModule {}
