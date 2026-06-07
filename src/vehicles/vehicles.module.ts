import { Module } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditModule } from '../audit/audit.module';
import { VehicleModelsModule } from '../vehicle-models/vehicle-models.module';
import { Vehicle } from './vehicle.entity';
import { VehiclesController } from './vehicles.controller';
import {
  InMemoryVehiclesRepository,
  VEHICLES_REPOSITORY,
  VehiclesRepository,
  VehiclesService,
} from './vehicles.service';

const isTest = process.env.NODE_ENV === 'test';

const vehiclesRepositoryProvider = isTest
  ? {
      provide: VEHICLES_REPOSITORY,
      useClass: InMemoryVehiclesRepository,
    }
  : {
      provide: VEHICLES_REPOSITORY,
      inject: [getRepositoryToken(Vehicle)],
      useFactory: (repository: Repository<Vehicle>): VehiclesRepository =>
        repository as unknown as VehiclesRepository,
    };

@Module({
  imports: [
    AuditModule,
    VehicleModelsModule,
    ...(isTest ? [] : [TypeOrmModule.forFeature([Vehicle])]),
  ],
  controllers: [VehiclesController],
  providers: [vehiclesRepositoryProvider, VehiclesService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
