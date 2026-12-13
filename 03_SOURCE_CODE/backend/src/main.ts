import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import * as express from 'express';
import { AppModule } from './app.module';

export async function createApp() {
  // bodyParser: false → we install our own JSON/urlencoded parsers so the
  // school V-Card logo/principal-sign (stored as base64 data-URLs inside the
  // `vcard_profile` setting) can exceed the default 100kb JSON body limit,
  // while still capturing req.rawBody — the Razorpay webhook verifies an
  // HMAC-SHA256 signature over the RAW request bytes (C87/BR-090).
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'], bodyParser: false });
  app.use(
    express.json({
      limit: '8mb',
      verify: (req: any, _res: any, buf: Buffer) => {
        (req as any).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: true, limit: '8mb' }));
  // The public commerce site (catalog/checkout/track) is served from a different
  // origin (static host) than the API — allow cross-origin calls so the browser
  // can reach /api/v1/public/*. Auth is Bearer-token based (no cookies), so
  // broad CORS is safe here.
  app.enableCors();
  app.setGlobalPrefix(process.env.API_PREFIX || 'api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );
  return app;
}

async function bootstrap() {
  const app = await createApp();
  const port = Number(process.env.PORT || 3000);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`edumid-m1 backend listening on :${port}`);
}
if (require.main === module) {
  void bootstrap();
}
