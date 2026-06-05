import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

describe('Brands (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let currentUserId: string;

  const uniqueBrandName = (label: string): string =>
    `${label} ${expect.getState().currentTestName} ${Date.now()}`.slice(
      0,
      120,
    );

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.SEED_USER_PASSWORD = 'seed-password';

    const { AppModule } = await import('../src/app.module');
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

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ nickname: 'aivacol', password: 'seed-password' })
      .expect(201);

    accessToken = loginResponse.body.access_token;
    currentUserId = loginResponse.body.user.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('creates, lists, reads, updates, and soft-deletes brands with JWT auth', async () => {
    const brandName = uniqueBrandName('Volvo');
    const updatedBrandName = uniqueBrandName('Volvo Trucks');

    const createResponse = await request(app.getHttpServer())
      .post('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: `  ${brandName}  ` })
      .expect(201);

    expect(createResponse.body).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: brandName,
        created_by: currentUserId,
        deleted_at: null,
      }),
    );

    const brandId = createResponse.body.id;

    await request(app.getHttpServer())
      .get(`/brands/${brandId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: brandId,
            name: brandName,
          }),
        );
      });

    await request(app.getHttpServer())
      .patch(`/brands/${brandId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: updatedBrandName })
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: brandId,
            name: updatedBrandName,
          }),
        );
      });

    await request(app.getHttpServer())
      .delete(`/brands/${brandId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: brandId,
            deleted_at: expect.any(String),
          }),
        );
      });

    await request(app.getHttpServer())
      .get('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).not.toEqual(
          expect.arrayContaining([expect.objectContaining({ id: brandId })]),
        );
      });
  });

  it('duplicate active brand name returns 409 and deleted brand name can be reused', async () => {
    const duplicateBrandName = uniqueBrandName('Scania');
    const reusableBrandName = uniqueBrandName('Mercedes-Benz');

    await request(app.getHttpServer())
      .post('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: duplicateBrandName })
      .expect(201);

    await request(app.getHttpServer())
      .post('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: duplicateBrandName })
      .expect(409);

    const deleteCandidate = await request(app.getHttpServer())
      .post('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: reusableBrandName })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/brands/${deleteCandidate.body.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: reusableBrandName })
      .expect(201);
  });

  it('rejects brand names longer than 120 characters', async () => {
    await request(app.getHttpServer())
      .post('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'A'.repeat(121) })
      .expect(400);
  });

  it('rejects missing brand token', async () => {
    await request(app.getHttpServer()).get('/brands').expect(401);
  });

  it('Swagger decorators expose Brands tag and Bearer auth', () => {
    const config = new DocumentBuilder()
      .setTitle('Aivacol Fleet Management API')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    const postBrandOperation = document.paths['/brands']?.post;

    expect(postBrandOperation).toBeDefined();
    expect(postBrandOperation?.tags).toContain('Brands');
    expect(postBrandOperation?.security).toEqual([{ bearer: [] }]);
    expect(postBrandOperation?.responses).toEqual(
      expect.objectContaining({
        '201': expect.any(Object),
        '400': expect.any(Object),
        '401': expect.any(Object),
        '409': expect.any(Object),
      }),
    );
  });
});
