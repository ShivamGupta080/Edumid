import { Module } from '@nestjs/common';
import { SchoolProofController, SchoolProofService } from './school-proof.controller';

/** School-side operations (proof sign-off) gated by RBAC + ABAC delegation. */
@Module({
  controllers: [SchoolProofController],
  providers: [SchoolProofService],
})
export class SchoolModule {}
