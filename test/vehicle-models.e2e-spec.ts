import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

describe('Vehicle Models (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let currentUserId: string;

  const uniqueName = (label: string): string =>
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

  async function createBrand(name = uniqueName('Volvo')): Promise<{
    id: string;
    name: string;
  }> {
    const response = await request(app.getHttpServer())
      .post('/brands')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name })
      .expect(201);

    return response.body;
  }

  it('creates, lists, reads, updates, and soft-deletes vehicle models with brand summary', async () => {
    const brand = await createBrand();
    const modelName = uniqueName('FH');
    const updatedModelName = uniqueName('FH Aero');

    const createResponse = await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: `  ${modelName}  `, brand_id: brand.id })
      .expect(201);

    expect(createResponse.body).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: modelName,
        created_by: currentUserId,
        deleted_at: null,
        brand: {
          id: brand.id,
          name: brand.name,
        },
      }),
    );

    const modelId = createResponse.body.id;

    await request(app.getHttpServer())
      .get(`/vehicle-models/${modelId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: modelId,
            name: modelName,
            brand: {
              id: brand.id,
              name: brand.name,
            },
          }),
        );
      });

    await request(app.getHttpServer())
      .patch(`/vehicle-models/${modelId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: updatedModelName, brand_id: brand.id })
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: modelId,
            name: updatedModelName,
            brand: {
              id: brand.id,
              name: brand.name,
            },
          }),
        );
      });

    await request(app.getHttpServer())
      .delete(`/vehicle-models/${modelId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: modelId,
            deleted_at: expect.any(String),
          }),
        );
      });

    await request(app.getHttpServer())
      .get('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).not.toEqual(
          expect.arrayContaining([expect.objectContaining({ id: modelId })]),
        );
      });
  });

  it('requires an active brand_id', async () => {
    const inactiveBrand = await createBrand(uniqueName('Inactive Volvo'));

    await request(app.getHttpServer())
      .delete(`/brands/${inactiveBrand.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: uniqueName('FH'), brand_id: inactiveBrand.id })
      .expect(404);

    await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: uniqueName('FM'),
        brand_id: 'd79a6ca1-a2bd-4d4e-996b-a9539e52f926',
      })
      .expect(404);
  });

  it('rejects duplicate active model name per active brand and allows reuse after delete', async () => {
    const brand = await createBrand(uniqueName('Scania'));
    const modelName = uniqueName('R');

    const firstModel = await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: modelName, brand_id: brand.id })
      .expect(201);

    await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: modelName, brand_id: brand.id })
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/vehicle-models/${firstModel.body.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: modelName, brand_id: brand.id })
      .expect(201);
  });

  it('uses /vehicle-models as the API route, not /models', async () => {
    await request(app.getHttpServer())
      .get('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/models')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404);
  });

  it('rejects invalid vehicle model id params', async () => {
    await request(app.getHttpServer())
      .get('/vehicle-models/not-a-uuid')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .patch('/vehicle-models/not-a-uuid')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: uniqueName('Invalid Id') })
      .expect(400);

    await request(app.getHttpServer())
      .delete('/vehicle-models/not-a-uuid')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);
  });

  it('validates request body fields', async () => {
    const brand = await createBrand(uniqueName('Mercedes-Benz'));

    await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'A'.repeat(121), brand_id: brand.id })
      .expect(400);

    await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: '   ', brand_id: brand.id })
      .expect(400);

    await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: uniqueName('Actros'), brand_id: 'not-a-uuid' })
      .expect(400);
  });

  it('rejects missing vehicle model token', async () => {
    await request(app.getHttpServer()).get('/vehicle-models').expect(401);
  });

  it('Swagger decorators expose Vehicle Models tag, Bearer auth, and expected responses', () => {
    const config = new DocumentBuilder()
      .setTitle('Aivacol Fleet Management API')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    const postVehicleModelOperation = document.paths['/vehicle-models']?.post;

    expect(postVehicleModelOperation).toBeDefined();
    expect(postVehicleModelOperation?.tags).toContain('Vehicle Models');
    expect(postVehicleModelOperation?.security).toEqual([{ bearer: [] }]);
    expect(postVehicleModelOperation?.responses).toEqual(
      expect.objectContaining({
        '201': expect.any(Object),
        '400': expect.any(Object),
        '401': expect.any(Object),
        '404': expect.any(Object),
        '409': expect.any(Object),
      }),
    );
  });
});
