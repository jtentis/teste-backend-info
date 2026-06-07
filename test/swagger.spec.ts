import { Test } from '@nestjs/testing';

import { createSwaggerDocument } from '../src/swagger';

describe('Swagger document', () => {
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.SEED_USER_PASSWORD = 'test-password';
  });

  it('exposes bearer auth, expected tags, and vehicle paths', async () => {
    const { AppModule } = (await import('../src/app.module')) as typeof import(
      '../src/app.module'
    );
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = moduleRef.createNestApplication();
    const document = createSwaggerDocument(app);

    expect(document.components?.securitySchemes?.bearer).toEqual(
      expect.objectContaining({
        scheme: 'bearer',
        type: 'http',
      }),
    );
    expect(document.tags?.map((tag) => tag.name)).toEqual(
      expect.arrayContaining([
        'Auth',
        'Users',
        'Brands',
        'Vehicle Models',
        'Vehicles',
        'Health',
      ]),
    );
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining(['/vehicles', '/vehicles/{id}']),
    );

    await app.close();
  });
});
