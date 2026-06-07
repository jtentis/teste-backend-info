import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import { AuthController } from '../src/auth/auth.controller';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { IS_PUBLIC_KEY } from '../src/common/decorators/public.decorator';

describe('Auth and route protection (e2e)', () => {
  let app: INestApplication;
  let moduleFixture: TestingModule;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.SEED_USER_PASSWORD = 'seed-password';

    const { AppModule } = await import('../src/app.module');
    moduleFixture = await Test.createTestingModule({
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
    await app?.close();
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

  it('marks login as public route metadata', () => {
    const authController = moduleFixture.get(AuthController, {
      strict: false,
    });

    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, authController.login),
    ).toBe(true);
  });

  it('lets public metadata bypass JWT guard without checking request path', () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => true),
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector);
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn(() => ({
        getRequest: jest.fn(() => ({ path: '/renamed-login-route' })),
      })),
    };

    expect(guard.canActivate(context as never)).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
  });
});
