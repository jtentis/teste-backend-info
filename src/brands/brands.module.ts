import { Module } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditModule } from '../audit/audit.module';
import { Brand } from './brand.entity';
import { BrandsController } from './brands.controller';
import {
  BRANDS_REPOSITORY,
  BrandsRepository,
  BrandsService,
  InMemoryBrandsRepository,
} from './brands.service';

const isTest = process.env.NODE_ENV === 'test';

const brandsRepositoryProvider = isTest
  ? {
      provide: BRANDS_REPOSITORY,
      useClass: InMemoryBrandsRepository,
    }
  : {
      provide: BRANDS_REPOSITORY,
      inject: [getRepositoryToken(Brand)],
      useFactory: (repository: Repository<Brand>): BrandsRepository =>
        repository as unknown as BrandsRepository,
    };

@Module({
  imports: [AuditModule, ...(isTest ? [] : [TypeOrmModule.forFeature([Brand])])],
  controllers: [BrandsController],
  providers: [brandsRepositoryProvider, BrandsService],
  exports: [BrandsService],
})
export class BrandsModule {}
