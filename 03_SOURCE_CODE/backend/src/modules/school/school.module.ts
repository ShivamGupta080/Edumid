import { Module } from '@nestjs/common';
import { SchoolProofController, SchoolProofService } from './school-proof.controller';
import { SchoolDataController } from './school-data.controller';
import { SchoolDataService } from './school-data.service';
import { SchoolAccessController, SchoolAccessService } from './school-access.controller';
import { SchoolAuditController, SchoolAuditService } from './school-audit.controller';
import { SchoolVcardController } from './school-vcard.controller';
import { SchoolVcardService } from './school-vcard.service';
import { SchoolDesignController } from './school-design.controller';
import { SchoolDesignService } from './school-design.service';
import { FormsModule } from '../forms/forms.module';
import { PushModule } from '../push/push.module';

/** School-side operations (proof sign-off) gated by RBAC + ABAC delegation. */
@Module({
  imports: [FormsModule, PushModule],
  controllers: [SchoolProofController, SchoolDataController, SchoolAccessController, SchoolAuditController, SchoolVcardController, SchoolDesignController],
  providers: [SchoolProofService, SchoolDataService, SchoolAccessService, SchoolAuditService, SchoolVcardService, SchoolDesignService],
  exports: [SchoolDataService],
})
export class SchoolModule {}
