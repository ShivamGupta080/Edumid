import { Module } from '@nestjs/common';
import { ReprintController } from './reprint.controller';
import { ReprintService } from './reprint.service';

/**
 * Reprint workflow (PRS §3.7 C31/C38/C57).
 * Tenant isolation / authority is enforced inside ReprintService (C51 tasks +
 * commission precedent — mixed Super Admin + Main/Sub Vendor + school-side actors,
 * so no scope decorator is used). NOT registered in app.module: the caller wires
 * ReprintModule into AppModule when the reprint feature is switched on.
 */
@Module({
  controllers: [ReprintController],
  providers: [ReprintService],
})
export class ReprintModule {}