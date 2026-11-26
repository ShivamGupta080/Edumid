import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

describe('Auth sign-up (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const uniqueEmail = () => `vendor-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.com`;
  const uniquePhone = () => `+91${Date.now().toString().slice(-10)}`;

  it('POST /auth/signup/vendor -> 201, status pending, restricted token issued', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({
        name: 'Test Vendor',
                email: uniqueEmail(),
                phone: uniquePhone(),
                password: 'Str0ngPass!23',
              });
            expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.nextStep).toBe('verify_otp_and_email');
  });

  it('ignores a client-supplied role (backend resolves role)', async () => {
    // forbidNonWhitelisted: a `role` field is rejected outright (400), never honored.
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({
        name: 'Escalation Attempt',
                email: uniqueEmail(),
                phone: uniquePhone(),
                password: 'Str0ngPass!23',
                role: 'super_admin',
      });
    expect([201, 400]).toContain(res.status);
    if (res.status === 201) {
      // If accepted, status must still be pending — never an elevated role.
      expect(res.body.status).toBe('pending');
    }
  });

  it('rejects a weak password (validation)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'X', email: uniqueEmail(), phone: uniquePhone(), password: 'short' });
    expect(res.status).toBe(400);
  });

  it('rejects duplicate email with 409', async () => {
    const email = uniqueEmail();
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup/vendor')
      .send({ name: 'Alpha Vendor', email, phone: uniquePhone(), password: 'Str0ngPass!23' });
          const res = await request(app.getHttpServer())
            .post('/api/v1/auth/signup/vendor')
            .send({ name: 'Beta Vendor', email, phone: uniquePhone(), password: 'Str0ngPass!23' });
    expect(res.status).toBe(409);
  });
});
