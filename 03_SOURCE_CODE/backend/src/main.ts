import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

export async function createApp() {
  // rawBody: true → Express keeps the exact request bytes in req.rawBody, which
  // the Razorpay webhook verifies (HMAC-SHA256) against the server-held secret
  // (C87/BR-090). Signature verification MUST use the raw body, not req.body.
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'], rawBody: true });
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
