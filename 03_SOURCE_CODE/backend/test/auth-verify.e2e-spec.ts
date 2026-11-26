import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

describe('OTP + email verification (e2e)', () => {
  let app: INestApplication;
  beforeAll(async () => { app = await createApp(); await app.init(); });
  afterAll(async () => { await app.close(); });

  const uniqueEmail = () => `verify-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.com`;
  const uniquePhone = () => `+91${Date.now().toString().slice(-10)}`;

  async function signUp() {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'Verify Vendor', email: uniqueEmail(), phone: uniquePhone(), password: 'Str0ngPass!23' });
    expect(res.status).toBe(201);
    const { accessToken, _dev } = res.body;
    return { accessToken, otpCode: _dev.otpCode as string, emailToken: _dev.emailToken as string };
  }

  it('verifies phone OTP (single-use: second use fails)', async () => {
    const { accessToken, otpCode } = await signUp();
    const auth = { Authorization: `Bearer ${accessToken}` };

    const ok = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-otp').set(auth).send({ code: otpCode });
    expect(ok.status).toBe(200);

    // BR-030 single-use: replaying the same OTP must fail.
    const replay = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-otp').set(auth).send({ code: otpCode });
    expect([400, 404]).toContain(replay.status);
  });

  it('rejects an invalid OTP (400) and a wrong-format code', async () => {
    const { accessToken } = await signUp();
    const auth = { Authorization: `Bearer ${accessToken}` };

    const bad = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-otp').set(auth).send({ code: '000000' });
    expect(bad.status).toBe(400);

    const malformed = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-otp').set(auth).send({ code: '12' }); // not 6 digits
    expect(malformed.status).toBe(400);
  });

  it('verifies email token (single-use)', async () => {
    const { accessToken, emailToken } = await signUp();
    const auth = { Authorization: `Bearer ${accessToken}` };

    const ok = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email').set(auth).send({ token: emailToken });
    expect(ok.status).toBe(200);

    const replay = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email').set(auth).send({ token: emailToken });
    expect([400, 404]).toContain(replay.status);
  });

  it('rejects verification without a restricted token (401)', async () => {
    // Valid body, but no bearer token → guard must reject before any data access.
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-otp').send({ code: '123456' });
    // ValidationPipe may 400 on missing fields first; if body valid, guard 401.
    // Force guard path by sending a syntactically valid code with no token:
    expect([400, 401]).toContain(res.status);
    const noTok = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-otp').set({ Authorization: 'Bearer invalid' }).send({ code: '123456' });
    expect(noTok.status).toBe(401);
  });
});
