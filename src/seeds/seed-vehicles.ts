import 'reflect-metadata';

import { readFile } from 'fs/promises';
import { resolve } from 'path';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { IsNull } from 'typeorm';

import { Brand } from '../brands/brand.entity';
import { User } from '../users/user.entity';
import { VehicleModel } from '../vehicle-models/vehicle-model.entity';
import { normalizeLicensePlate } from '../vehicles/utils/normalize-license-plate';
import { Vehicle } from '../vehicles/vehicle.entity';

type SeedVehicle = {
  brand: string;
  model: string;
  license_plate: string;
  chassis: string;
  renavam: string;
  year: number;
};

async function loadSeedVehicles(): Promise<SeedVehicle[]> {
  const seedPath = resolve(process.cwd(), 'seed_vehicles.json');
  const payload = await readFile(seedPath, 'utf8');

  return JSON.parse(payload) as SeedVehicle[];
}

async function main(): Promise<void> {
  loadEnv();
  useHostDatabaseWhenRunningLocally();
  const seedVehicles = await loadSeedVehicles();
  const { default: dataSource } = await import('../database/data-source');

  await dataSource.initialize();

  const brandRepository = dataSource.getRepository(Brand);
  const modelRepository = dataSource.getRepository(VehicleModel);
  const vehicleRepository = dataSource.getRepository(Vehicle);
  const userRepository = dataSource.getRepository(User);
  const seedUser = await userRepository.findOne({
    where: { nickname: 'aivacol', deleted_at: IsNull() },
  });

  for (const seedVehicle of seedVehicles) {
    let brand = await brandRepository.findOne({
      where: { name: seedVehicle.brand, deleted_at: IsNull() },
    });

    if (!brand) {
      brand = await brandRepository.save(
        brandRepository.create({
          name: seedVehicle.brand,
          created_by: seedUser?.id ?? null,
          deleted_at: null,
        }),
      );
    }

    let model = await modelRepository.findOne({
      where: {
        name: seedVehicle.model,
        brand_id: brand.id,
        deleted_at: IsNull(),
      },
    });

    if (!model) {
      model = await modelRepository.save(
        modelRepository.create({
          name: seedVehicle.model,
          brand_id: brand.id,
          brand,
          created_by: seedUser?.id ?? null,
          deleted_at: null,
        }),
      );
    }

    const licensePlate = normalizeLicensePlate(seedVehicle.license_plate);
    const vehicle = await vehicleRepository.findOne({
      where: { license_plate: licensePlate, deleted_at: IsNull() },
    });

    if (vehicle) {
      continue;
    }

    await vehicleRepository.save(
      vehicleRepository.create({
        license_plate: licensePlate,
        chassis: seedVehicle.chassis,
        renavam: seedVehicle.renavam,
        year: seedVehicle.year,
        model_id: model.id,
        model,
        created_by: seedUser?.id ?? null,
        deleted_at: null,
      }),
    );
  }

  await dataSource.destroy();
}

function useHostDatabaseWhenRunningLocally(): void {
  if (
    process.env.DB_HOST === 'sqlserver' &&
    process.env.RUNNING_IN_DOCKER !== 'true'
  ) {
    process.env.DB_HOST = 'localhost';
  }
}

main().catch(async (error: unknown) => {
  void closeDataSourceIfInitialized();

  throw error;
});

async function closeDataSourceIfInitialized(): Promise<void> {
  const { default: dataSource } = await import('../database/data-source');

  if (dataSource instanceof DataSource && dataSource.isInitialized) {
    await dataSource.destroy();
  }
}
