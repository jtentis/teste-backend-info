import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

import { buildTypeOrmOptions } from './database.module';

const configService = new ConfigService(process.env);

export default new DataSource(
  buildTypeOrmOptions(configService, process.env.NODE_ENV),
);
