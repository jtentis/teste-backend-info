import 'reflect-metadata';

import { plainToInstance, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
  Max,
  Min,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsOptional()
  @IsString()
  NODE_ENV?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT?: number;

  @IsString()
  @IsNotEmpty()
  JWT_SECRET!: string;

  @IsString()
  @IsNotEmpty()
  JWT_EXPIRES_IN!: string;

  @IsString()
  @IsNotEmpty()
  SEED_USER_PASSWORD!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  DB_HOST!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT!: number;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  DB_USERNAME!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  DB_PASSWORD!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  DB_DATABASE!: string;

  @IsOptional()
  @IsString()
  DB_MIGRATIONS_RUN?: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  REDIS_HOST!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  REDIS_PORT!: number;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  REDIS_PASSWORD!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  REDIS_VEHICLE_CACHE_TTL_SECONDS!: number;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  MONGODB_URI!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  RABBITMQ_URL!: string;

  @ValidateIf((environment) => environment.NODE_ENV !== 'test')
  @IsString()
  @IsNotEmpty()
  RABBITMQ_EXCHANGE!: string;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }

  return config;
}
