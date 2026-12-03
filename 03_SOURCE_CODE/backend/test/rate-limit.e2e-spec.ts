import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

/**
 * Public rate limiting — per-route independence (fixes RATE_LIMIT_SHARED_BUCKET).
 *
 * Regression: the guard keyed its sliding-window bucket by IP ONLY, so a burst
 * on GET /catalog (max 120/min) filled the shared bucket and starved
 * POST /checkout (max 10/min) — the money action got 429 from catalogue
 * traffic. Each route must enforce its own @RateLimit cap independently.
 */
describe('Public rate limiting — per-route independence (RATE_LIMIT_SHARED_BUCKET)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('a burst on GET /catalog (max 120) does NOT starve POST /checkout (max 10)', async () => {
    // Fill the catalog bucket to its cap (120).
    for (let i = 0; i < 120; i++) {
      await request(app.getHttpServer()).get('/api/v1/public/catalog');
    }
    // The 121st catalog request is now rate-limited (429)...
    const catalogOver = await request(app.getHttpServer()).get('/api/v1/public/catalog');
    expect(catalogOver.status).toBe(429);
    // ...but checkout is a DIFFERENT route with its OWN bucket. Even after the
    // catalog burst it must NOT be 429 (it returns 4xx for an empty body — the
    // point is it is not RATE_LIMITED).
    const checkout = await request(app.getHttpServer())
      .post('/api/v1/public/checkout')
      .send({});
    expect(checkout.status).not.toBe(429);
  });

  it('checkout enforces its own cap of 10/min (the 11th request in a window is 429)', async () => {
    let last: request.Response | undefined;
    for (let i = 0; i < 11; i++) {
      last = await request(app.getHttpServer())
        .post('/api/v1/public/checkout')
        .send({});
    }
    expect(last!.status).toBe(429);
  });
});
