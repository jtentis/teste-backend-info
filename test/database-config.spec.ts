import { ConfigService } from '@nestjs/config';

import { buildTypeOrmOptions } from '../src/database/database.module';

describe('database configuration', () => {
  function configService(
    values: Record<string, string>,
  ): Pick<ConfigService, 'getOrThrow'> {
    return {
      getOrThrow: jest.fn((key: string) => values[key]),
    };
  }

  it('maps required environment variables to SQL Server TypeORM options', () => {
    const options = buildTypeOrmOptions(
      configService({
        DB_HOST: 'sqlserver',
        DB_PORT: '1433',
        DB_USERNAME: 'sa',
        DB_PASSWORD: 'StrongPassword123!',
        DB_DATABASE: 'fleet_management',
      }) as ConfigService,
    );

    expect(options).toEqual(
      expect.objectContaining({
        type: 'mssql',
        host: 'sqlserver',
        port: 1433,
        username: 'sa',
        password: 'StrongPassword123!',
        database: 'fleet_management',
        synchronize: false,
        migrationsRun: false,
        options: {
          encrypt: false,
          trustServerCertificate: true,
        },
      }),
    );
  });

  it('configures migrations outside test environments without auto-running them', () => {
    const options = buildTypeOrmOptions(
      configService({
        DB_HOST: 'sqlserver',
        DB_PORT: '1433',
        DB_USERNAME: 'sa',
        DB_PASSWORD: 'StrongPassword123!',
        DB_DATABASE: 'fleet_management',
      }) as ConfigService,
      'production',
    );

    expect(options.migrationsRun).toBe(false);
    expect(options.migrations).toEqual([
      expect.stringContaining('migrations'),
    ]);
  });
});
