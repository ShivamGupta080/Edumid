import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, Req } from '@nestjs/common';
import { DesignService } from './design.service';
import { RequirePermission, RequireScope, RequireScopeAny } from '../../common/guards/permissions.decorator';
import {
  CreateDesignDto,
  PublishRevisionDto,
  CreateInstanceDto,
  UpdateMappingsDto,
  GenerateProofDto,
  CreateBatchDto,
  RaiseChangeDto,
  DecideChangeDto,
  EnqueueJobDto,
  ReviewProofDto,
} from './design.dto';

/**
 * Reusable Design Library — endpoint contract (Design Studio VDP v1.0 / spec §19).
 *
 * IMPLEMENTED (migration 0014_design_vdp.sql extends the existing design/proof layer
 * from 0003 — templates/template_versions/proofs reused; Layer 2 instances, mappings,
 * print batches, change control, field registry and job queue added). Tenant scope is
 * enforced server-side by RequirePermission / RequireScope guards — never client-supplied.
 */
@Controller()
export class DesignController {
  constructor(private readonly design: DesignService) {}

  // Layer 1 — master designs
  @Post('api/designs')
  @RequirePermission('design.create')
  @RequireScope('vendor')
  create(@Req() req: any, @Body() body: CreateDesignDto) { return this.design.createDesign(req.user, body); }

  @Post('api/designs/:id/revisions')
  @RequirePermission('design.revision.publish')
  @RequireScope('vendor')
  publish(@Req() req: any, @Param('id') id: string, @Body() body: PublishRevisionDto) { return this.design.publishRevision(req.user, id, body); }

  @Get('api/designs')
  @RequirePermission('design.list')
  @RequireScopeAny('vendor', 'campus')
  list(@Req() req: any) { return this.design.listDesigns(req.user); }

  // Layer 2 — project instances
  @Post('api/projects/:pid/instances')
  @RequirePermission('design.instance.create')
  @RequireScope('client')
  createInstance(@Req() req: any, @Param('pid') projectId: string, @Body() body: CreateInstanceDto) { return this.design.createInstance(req.user, projectId, body); }

  @Put('api/instances/:id/mappings')
  @RequirePermission('design.instance.map')
  @RequireScope('client')
  mapFields(@Req() req: any, @Param('id') instanceId: string, @Body() body: UpdateMappingsDto) { return this.design.updateMappings(req.user, instanceId, body); }

  @Post('api/instances/:id/proofs')
  @RequirePermission('design.instance.proof.generate')
  @RequireScope('client')
  generateProof(@Req() req: any, @Param('id') instanceId: string, @Body() body: GenerateProofDto) { return this.design.generateProof(req.user, instanceId, body); }

  @Post('api/proofs/:id/lock')
  @RequirePermission('design.proof.lock')
  @RequireScope('client')
  lockProof(@Req() req: any, @Param('id') proofId: string) { return this.design.lockProof(req.user, proofId); }

  // Production — print batches
  @Post('api/batches')
  @RequirePermission('design.batch.create')
  @RequireScope('vendor')
  createBatch(@Req() req: any, @Body() body: CreateBatchDto) { return this.design.createBatch(req.user, body); }

  @Post('api/batches/:id/release')
  @RequirePermission('design.batch.release')
  @RequireScope('vendor')
  releaseBatch(@Req() req: any, @Param('id') batchId: string) { return this.design.releaseBatch(req.user, batchId); }

  @Get('api/batches')
  @RequirePermission('design.batch.list')
  @RequireScopeAny('vendor', 'campus')
  listBatches(@Req() req: any) { return this.design.listBatches(req.user); }

  // Change control (post-lock)
  @Post('api/designs/:id/change-requests')
  @RequirePermission('design.change.raise')
  @RequireScope('vendor')
  raiseChange(@Req() req: any, @Param('id') designId: string, @Body() body: RaiseChangeDto) { return this.design.raiseChange(req.user, designId, body); }

  @Post('api/change-requests/:id/decide')
  @RequirePermission('design.change.decide')
  @RequireScope('vendor')
  decideChange(@Req() req: any, @Param('id') changeId: string, @Body() body: DecideChangeDto) { return this.design.decideChange(req.user, changeId, body); }

  @Get('api/change-requests')
  @RequirePermission('design.change.list')
  @RequireScopeAny('vendor', 'campus')
  listChangeRequests(@Req() req: any) { return this.design.listChangeRequests(req.user); }

  // Background workers
  @Post('api/jobs')
  @RequirePermission('design.job.enqueue')
  enqueueJob(@Req() req: any, @Body() body: EnqueueJobDto) { return this.design.enqueueJob(req.user, body); }

  // ───────────── Designer app (BW3 · matrix DS1/DS2) ─────────────
  // Vendor-scoped: the service gates the VENDOR role set + owner_vendor_id.

  /** DS1 — GET /api/designer/proof-queue: the caller vendor's proofs awaiting
   *  review. Served at BOTH `/designer/proof-queue` (the declared path) and
   *  `/api/designer/proof-queue` (sibling of every other route here). */
  @Get(['designer/proof-queue', 'api/designer/proof-queue'])
  @RequireScope('vendor')
  proofQueue(@Req() req: any) { return this.design.designerProofQueue(req.user); }

  /** DS2 — POST /api/proofs/:id/review `{decision:'approve'|'reject', note?}`:
   *  approve = the existing design lock state machine; reject = rejected status
   *  + reason (vendor scope enforced). Distinct from the photos M4 endpoint
   *  `POST /proofs/:proofId/review`, which reviews the photo `proofs` table, so
   *  the design proof is served at `/designer/proofs/:id/review` and
   *  `/api/proofs/:id/review` (next to `/api/proofs/:id/lock`). */
  @Post(['designer/proofs/:id/review', 'api/proofs/:id/review'])
  @HttpCode(HttpStatus.OK)
  @RequireScope('vendor')
  reviewProof(@Req() req: any, @Param('id') id: string, @Body() body: ReviewProofDto) {
    return this.design.reviewProof(req.user, id, body);
  }
}
