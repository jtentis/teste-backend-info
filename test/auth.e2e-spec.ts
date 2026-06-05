import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';

describe('Auth and route protection (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.SEED_USER_PASSWORD = 'seed-password';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('logs in seed user with nickname and configured password returning a JWT', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ nickname: 'aivacol', password: 'seed-password' })
      .expect(201);

    expect(response.body).toEqual({
      access_token: expect.any(String),
      expires_in: '1h',
      user: expect.objectContaining({
        nickname: 'aivacol',
        email: expect.any(String),
      }),
    });
    expect(response.body.user.password_hash).toBeUndefined();
  });

  it('rejects protected users route without token', async () => {
    await request(app.getHttpServer()).get('/users').expect(401);
  });

  it('accepts protected users route with a valid token', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ nickname: 'aivacol', password: 'seed-password' })
      .expect(201);

    const response = await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${loginResponse.body.access_token}`)
      .expect(200);

    expect(response.body).toEqual([
      expect.objectContaining({
        nickname: 'aivacol',
        email: expect.any(String),
      }),
    ]);
    expect(response.body[0].password_hash).toBeUndefined();
  });
});
