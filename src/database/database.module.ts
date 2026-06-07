import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';

export function buildTypeOrmOptions(
  configService: ConfigService,
  nodeEnv = process.env.NODE_ENV,
): DataSourceOptions {
  const migrationsRun =
    configService.get?.<string | undefined>('DB_MIGRATIONS_RUN') === 'true';

  return {
    type: 'mssql',
    host: configService.getOrThrow<string>('DB_HOST'),
    port: Number(configService.getOrThrow<string>('DB_PORT')),
    username: configService.getOrThrow<string>('DB_USERNAME'),
    password: configService.getOrThrow<string>('DB_PASSWORD'),
    database: configService.getOrThrow<string>('DB_DATABASE'),
    entities: [__dirname + '/../**/*.entity{.ts,.js}'],
    migrations: nodeEnv === 'test' ? [] : [__dirname + '/../migrations/*{.ts,.js}'],
    synchronize: false,
    migrationsRun,
    options: {
      encrypt: false,
      trustServerCertificate: true,
    },
  };
}

const typeOrmImports =
  process.env.NODE_ENV === 'test'
    ? []
    : [
        TypeOrmModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (configService: ConfigService) =>
            buildTypeOrmOptions(configService),
        }),
      ];

@Module({
  imports: typeOrmImports,
})
export class DatabaseModule {}
