import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';

import { buildTypeOrmOptions } from './database.module';

loadEnv();

const configService = new ConfigService(process.env);

export default new DataSource(
  buildTypeOrmOptions(configService, process.env.NODE_ENV),
);
