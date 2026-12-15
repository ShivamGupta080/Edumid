import { Module } from '@nestjs/common';
import { AbacModule } from '../../common/abac/abac.module';
import { SchoolProofController, SchoolProofService } from './school-proof.controller';
import { SchoolDataController } from './school-data.controller';
import { SchoolDataService } from './school-data.service';
import { SchoolAccessController, SchoolAccessService } from './school-access.controller';
import { SchoolAuditController, SchoolAuditService } from './school-audit.controller';
import { SchoolVcardController } from './school-vcard.controller';
import { SchoolVcardService } from './school-vcard.service';

/** School-side operations (proof sign-off) gated by RBAC + ABAC delegation. */
@Module({
  imports: [AbacModule],
  controllers: [SchoolProofController, SchoolDataController, SchoolAccessController, SchoolAuditController, SchoolVcardController],
  providers: [SchoolProofService, SchoolDataService, SchoolAccessService, SchoolAuditService, SchoolVcardService],
})
export class SchoolModule {}
