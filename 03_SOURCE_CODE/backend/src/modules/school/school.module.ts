import { Module } from '@nestjs/common';
import { SchoolProofController, SchoolProofService } from './school-proof.controller';
import { SchoolDataController } from './school-data.controller';
import { SchoolDataService } from './school-data.service';
import { SchoolAccessController, SchoolAccessService } from './school-access.controller';
import { SchoolAuditController, SchoolAuditService } from './school-audit.controller';

/** School-side operations (proof sign-off) gated by RBAC + ABAC delegation. */
@Module({
  controllers: [SchoolProofController, SchoolDataController, SchoolAccessController, SchoolAuditController],
  providers: [SchoolProofService, SchoolDataService, SchoolAccessService, SchoolAuditService],
})
export class SchoolModule {}
