import { ConfigService } from '@nestjs/config';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { DataSource } from 'typeorm';

import { validateEnvironment } from '../src/config/env.validation';
import { buildTypeOrmOptions } from '../src/database/database.module';

describe('database configuration', () => {
  const databaseEnvKeys = [
    'DB_HOST',
    'DB_PORT',
    'DB_USERNAME',
    'DB_PASSWORD',
    'DB_DATABASE',
  ] as const;

  let originalCwd: string;
  let originalEnv: NodeJS.ProcessEnv;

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

  describe('environment validation', () => {
    it('requires auth and seed settings at boot', () => {
      expect(() =>
        validateEnvironment({
          PORT: '3000',
        }),
      ).toThrow(/JWT_SECRET/);
    });

    it('accepts configured auth and seed settings', () => {
      expect(
        validateEnvironment({
          PORT: '3000',
          JWT_SECRET: 'test-jwt-secret',
          JWT_EXPIRES_IN: '1h',
          SEED_USER_PASSWORD: 'seed-password',
          DB_HOST: 'sqlserver',
          DB_PORT: '1433',
          DB_USERNAME: 'sa',
          DB_PASSWORD: 'StrongPassword123!',
          DB_DATABASE: 'fleet_management',
          REDIS_HOST: 'redis',
          REDIS_PORT: '6379',
          REDIS_PASSWORD: 'redis-password',
          REDIS_VEHICLE_CACHE_TTL_SECONDS: '60',
          MONGODB_URI: 'mongodb://localhost:27017/fleet_management',
          RABBITMQ_URL: 'amqp://localhost:5672',
          RABBITMQ_EXCHANGE: 'fleet.domain.events',
        }),
      ).toEqual(
        expect.objectContaining({
          JWT_SECRET: 'test-jwt-secret',
          JWT_EXPIRES_IN: '1h',
          SEED_USER_PASSWORD: 'seed-password',
          DB_HOST: 'sqlserver',
          DB_PORT: '1433',
          DB_USERNAME: 'sa',
          DB_PASSWORD: 'StrongPassword123!',
          DB_DATABASE: 'fleet_management',
          REDIS_HOST: 'redis',
          REDIS_PORT: '6379',
          REDIS_PASSWORD: 'redis-password',
          REDIS_VEHICLE_CACHE_TTL_SECONDS: '60',
          MONGODB_URI: 'mongodb://localhost:27017/fleet_management',
          RABBITMQ_URL: 'amqp://localhost:5672',
          RABBITMQ_EXCHANGE: 'fleet.domain.events',
        }),
      );
    });

    it('requires Redis and MongoDB settings outside test environments', () => {
      expect(() =>
        validateEnvironment({
          NODE_ENV: 'production',
          JWT_SECRET: 'test-jwt-secret',
          JWT_EXPIRES_IN: '1h',
          SEED_USER_PASSWORD: 'seed-password',
        }),
      ).toThrow(/REDIS_HOST/);
    });

    it('allows tests to boot without live Redis settings', () => {
      expect(
        validateEnvironment({
          NODE_ENV: 'test',
          JWT_SECRET: 'test-jwt-secret',
          JWT_EXPIRES_IN: '1h',
          SEED_USER_PASSWORD: 'seed-password',
        }),
      ).toEqual(
        expect.objectContaining({
          NODE_ENV: 'test',
          JWT_SECRET: 'test-jwt-secret',
          JWT_EXPIRES_IN: '1h',
          SEED_USER_PASSWORD: 'seed-password',
        }),
      );
    });
  });

  describe('TypeORM CLI data source', () => {
    beforeEach(() => {
      originalCwd = process.cwd();
      originalEnv = { ...process.env };

      for (const key of databaseEnvKeys) {
        delete process.env[key];
      }

      jest.resetModules();
    });

    afterEach(() => {
      process.chdir(originalCwd);
      process.env = originalEnv;
      jest.resetModules();
    });

    it('loads database settings from .env before building standalone options', async () => {
      const envDir = mkdtempSync(join(tmpdir(), 'fleet-db-env-'));
      process.chdir(envDir);
      writeFileSync(
        join(envDir, '.env'),
        [
          'DB_HOST=env-sqlserver',
          'DB_PORT=11433',
          'DB_USERNAME=env-user',
          'DB_PASSWORD=env-password',
          'DB_DATABASE=env-database',
        ].join('\n'),
      );

      try {
        const { default: dataSource } = (await import(
          '../src/database/data-source'
        )) as { default: DataSource };

        expect(dataSource.options).toEqual(
          expect.objectContaining({
            host: 'env-sqlserver',
            port: 11433,
            username: 'env-user',
            password: 'env-password',
            database: 'env-database',
          }),
        );
      } finally {
        process.chdir(originalCwd);
        rmSync(envDir, { recursive: true, force: true });
      }
    });
  });
});
