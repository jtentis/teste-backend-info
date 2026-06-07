import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

describe('Vehicles (e2e)', () => {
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

  async function createVehicleModel(
    name = uniqueName('FH'),
  ): Promise<{
    id: string;
    name: string;
    brand: { id: string; name: string };
  }> {
    const brand = await createBrand();
    const response = await request(app.getHttpServer())
      .post('/vehicle-models')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, brand_id: brand.id })
      .expect(201);

    return response.body;
  }

  it('creates, lists, filters, reads, updates, and soft-deletes vehicles with model summary', async () => {
    const model = await createVehicleModel();

    const createResponse = await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        license_plate: ' abc 1d23 ',
        chassis: ' 9BWZZZ377VT004251 ',
        renavam: ' 12345678901 ',
        year: 2025,
        model_id: model.id,
      })
      .expect(201);

    expect(createResponse.body).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: model.id,
        created_by: currentUserId,
        deleted_at: null,
        model: {
          id: model.id,
          name: model.name,
          brand: {
            id: model.brand.id,
            name: model.brand.name,
          },
        },
      }),
    );

    const vehicleId = createResponse.body.id;

    await request(app.getHttpServer())
      .get('/vehicles')
      .query({
        license_plate: ' abc 1d23 ',
        model_id: model.id,
        brand_id: model.brand.id,
        year: 2025,
      })
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.arrayContaining([expect.objectContaining({ id: vehicleId })]),
        );
      });

    await request(app.getHttpServer())
      .get(`/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: vehicleId,
            license_plate: 'ABC1D23',
            model: expect.objectContaining({ id: model.id }),
          }),
        );
      });

    await request(app.getHttpServer())
      .patch(`/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ license_plate: ' def 4g56 ' })
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: vehicleId,
            license_plate: 'DEF4G56',
          }),
        );
      });

    await request(app.getHttpServer())
      .delete(`/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(
          expect.objectContaining({
            id: vehicleId,
            deleted_at: expect.any(String),
          }),
        );
      });

    await request(app.getHttpServer())
      .get('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).not.toEqual(
          expect.arrayContaining([expect.objectContaining({ id: vehicleId })]),
        );
      });
  });

  it('rejects invalid year values', async () => {
    const model = await createVehicleModel();
    const futureYear = new Date().getFullYear() + 2;

    await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 1899,
        model_id: model.id,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        license_plate: 'ABC1D24',
        chassis: '9BWZZZ377VT004252',
        renavam: '12345678902',
        year: futureYear,
        model_id: model.id,
      })
      .expect(400);

    await request(app.getHttpServer())
      .get('/vehicles')
      .query({ year: 1899 })
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .get('/vehicles')
      .query({ year: futureYear })
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);
  });

  it('requires an active model_id', async () => {
    const inactiveModel = await createVehicleModel(uniqueName('Inactive FH'));

    await request(app.getHttpServer())
      .delete(`/vehicle-models/${inactiveModel.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: inactiveModel.id,
      })
      .expect(404);
  });

  it('rejects duplicate active vehicle identifiers and allows reuse after delete', async () => {
    const model = await createVehicleModel();

    const firstVehicle = await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: model.id,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        license_plate: ' ABC1D23 ',
        chassis: '9BWZZZ377VT004252',
        renavam: '12345678902',
        year: 2025,
        model_id: model.id,
      })
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/vehicles/${firstVehicle.body.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/vehicles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: model.id,
      })
      .expect(201);
  });

  it('rejects invalid vehicle ids and UUID query params', async () => {
    await request(app.getHttpServer())
      .get('/vehicles/not-a-uuid')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .get('/vehicles')
      .query({ model_id: 'not-a-uuid' })
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .get('/vehicles')
      .query({ brand_id: 'not-a-uuid' })
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);
  });

  it('rejects missing vehicle token', async () => {
    await request(app.getHttpServer()).get('/vehicles').expect(401);
  });

  it('Swagger decorators expose Vehicles tag, Bearer auth, and expected responses', () => {
    const config = new DocumentBuilder()
      .setTitle('Aivacol Fleet Management API')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    const postVehicleOperation = document.paths['/vehicles']?.post;

    expect(postVehicleOperation).toBeDefined();
    expect(postVehicleOperation?.tags).toContain('Vehicles');
    expect(postVehicleOperation?.security).toEqual([{ bearer: [] }]);
    expect(postVehicleOperation?.responses).toEqual(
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
