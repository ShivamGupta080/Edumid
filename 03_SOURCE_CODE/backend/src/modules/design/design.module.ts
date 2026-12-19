import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { DesignController } from './design.controller';
import { DesignService } from './design.service';
import { FormsModule } from '../forms/forms.module';

/**
 * Reusable Design Library — 3-layer architecture (Master → Project Instance → Locked Proof).
 *
 * IMPLEMENTED (D2-resolved): Layer 1 reuses templates/template_versions (0003); Layer 2/3
 * plus field registry, print batches, change control and job queue are added by
 * migration 0014_design_vdp.sql. Endpoints are permission-gated server-side.
 */
@Module({
  imports: [DbModule, FormsModule],
  controllers: [DesignController],
  providers: [DesignService],
  exports: [DesignService],
})
export class DesignModule {}
