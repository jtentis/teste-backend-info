import { Module } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditModule } from '../audit/audit.module';
import { BrandsModule } from '../brands/brands.module';
import { VehicleModel } from './vehicle-model.entity';
import { VehicleModelsController } from './vehicle-models.controller';
import {
  InMemoryVehicleModelsRepository,
  VEHICLE_MODELS_REPOSITORY,
  VehicleModelsRepository,
  VehicleModelsService,
} from './vehicle-models.service';

const isTest = process.env.NODE_ENV === 'test';

const vehicleModelsRepositoryProvider = isTest
  ? {
      provide: VEHICLE_MODELS_REPOSITORY,
      useClass: InMemoryVehicleModelsRepository,
    }
  : {
      provide: VEHICLE_MODELS_REPOSITORY,
      inject: [getRepositoryToken(VehicleModel)],
      useFactory: (
        repository: Repository<VehicleModel>,
      ): VehicleModelsRepository =>
        repository as unknown as VehicleModelsRepository,
    };

@Module({
  imports: [
    AuditModule,
    BrandsModule,
    ...(isTest ? [] : [TypeOrmModule.forFeature([VehicleModel])]),
  ],
  controllers: [VehicleModelsController],
  providers: [vehicleModelsRepositoryProvider, VehicleModelsService],
  exports: [VehicleModelsService],
})
export class VehicleModelsModule {}
