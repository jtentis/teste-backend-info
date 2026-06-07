import { ConflictException, NotFoundException } from '@nestjs/common';
import { getMetadataArgsStorage } from 'typeorm';

import {
  BrandsService,
  InMemoryBrandsRepository,
} from '../src/brands/brands.service';
import { AuthenticatedUser } from '../src/common/interfaces/authenticated-user.interface';
import {
  InMemoryVehicleModelsRepository,
  VehicleModelsService,
} from '../src/vehicle-models/vehicle-models.service';
import { Vehicle } from '../src/vehicles/vehicle.entity';
import {
  InMemoryVehiclesRepository,
  VehiclesService,
} from '../src/vehicles/vehicles.service';

describe('VehiclesService', () => {
  const currentUser: AuthenticatedUser = {
    id: 'user-id',
    nickname: 'aivacol',
    email: 'admin@aivacol.test',
  };

  function services(): {
    brandsRepository: InMemoryBrandsRepository;
    vehicleModelsRepository: InMemoryVehicleModelsRepository;
    vehiclesRepository: InMemoryVehiclesRepository;
    vehiclesService: VehiclesService;
    vehicleModelsService: VehicleModelsService;
  } {
    const brandsRepository = new InMemoryBrandsRepository();
    const brandsService = new BrandsService(brandsRepository);
    const vehicleModelsRepository = new InMemoryVehicleModelsRepository();
    const vehicleModelsService = new VehicleModelsService(
      vehicleModelsRepository,
      brandsService,
    );
    const vehiclesRepository = new InMemoryVehiclesRepository();
    const vehiclesService = new VehiclesService(
      vehiclesRepository,
      vehicleModelsService,
    );

    return {
      brandsRepository,
      vehicleModelsRepository,
      vehiclesRepository,
      vehiclesService,
      vehicleModelsService,
    };
  }

  async function createActiveModel(): Promise<{
    modelId: string;
    vehiclesService: VehiclesService;
    vehicleModelsService: VehicleModelsService;
  }> {
    const setup = services();
    const brand = await setup.brandsRepository.save(
      setup.brandsRepository.create({ name: 'Volvo' }),
    );
    const model = await setup.vehicleModelsService.create(
      { name: 'FH', brand_id: brand.id },
      currentUser,
    );

    return {
      modelId: model.id,
      vehiclesService: setup.vehiclesService,
      vehicleModelsService: setup.vehicleModelsService,
    };
  }

  it('uses vehicles as the database table name', () => {
    const tableMetadata = getMetadataArgsStorage().tables.find(
      (table) => table.target === Vehicle,
    );

    expect(tableMetadata?.name).toBe('vehicles');
  });

  it.each([
    ['license_plate', { license_plate: 'ABC1D23' }],
    ['chassis', { chassis: '9BWZZZ377VT004251' }],
    ['renavam', { renavam: '12345678901' }],
  ])(
    'duplicate active %s returns 409',
    async (_field, duplicateOverride) => {
      const { vehiclesService, modelId } = await createActiveModel();

      await vehiclesService.create(
        {
          license_plate: 'ABC1D23',
          chassis: '9BWZZZ377VT004251',
          renavam: '12345678901',
          year: 2025,
          model_id: modelId,
        },
        currentUser,
      );

      await expect(
        vehiclesService.create(
          {
            license_plate: 'DEF4G56',
            chassis: '9BWZZZ377VT004252',
            renavam: '12345678902',
            year: 2025,
            model_id: modelId,
            ...duplicateOverride,
          },
          currentUser,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('soft-deleted vehicle does not appear in list', async () => {
    const { vehiclesService, modelId } = await createActiveModel();
    const activeVehicle = await vehiclesService.create(
      {
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: modelId,
      },
      currentUser,
    );
    const deletedVehicle = await vehiclesService.create(
      {
        license_plate: 'DEF4G56',
        chassis: '9BWZZZ377VT004252',
        renavam: '12345678902',
        year: 2025,
        model_id: modelId,
      },
      currentUser,
    );

    await vehiclesService.remove(deletedVehicle.id);

    await expect(vehiclesService.findAll()).resolves.toEqual([
      expect.objectContaining({
        id: activeVehicle.id,
        license_plate: 'ABC1D23',
        deleted_at: null,
      }),
    ]);
  });

  it('deleted identifiers can be reused', async () => {
    const { vehiclesService, modelId } = await createActiveModel();
    const originalVehicle = await vehiclesService.create(
      {
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: modelId,
      },
      currentUser,
    );

    await vehiclesService.remove(originalVehicle.id);

    await expect(
      vehiclesService.create(
        {
          license_plate: 'ABC1D23',
          chassis: '9BWZZZ377VT004251',
          renavam: '12345678901',
          year: 2025,
          model_id: modelId,
        },
        currentUser,
      ),
    ).resolves.toEqual(
      expect.objectContaining({
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        deleted_at: null,
      }),
    );
  });

  it('inactive model returns 404', async () => {
    const { vehiclesService, vehicleModelsService, modelId } =
      await createActiveModel();
    await vehicleModelsService.remove(modelId);

    await expect(
      vehiclesService.create(
        {
          license_plate: 'ABC1D23',
          chassis: '9BWZZZ377VT004251',
          renavam: '12345678901',
          year: 2025,
          model_id: modelId,
        },
        currentUser,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each(['model', 'brand'])(
    'missing %s relation is not returned and single read returns 404',
    async (relationName) => {
      const setup = services();
      const now = new Date();
      const vehicle = setup.vehiclesRepository.create({
        id: '11111111-1111-4111-8111-111111111111',
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: '22222222-2222-4222-8222-222222222222',
        model: {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'FH',
          brand_id: '33333333-3333-4333-8333-333333333333',
          brand: {
            id: '33333333-3333-4333-8333-333333333333',
            name: 'Volvo',
            created_at: now,
            updated_at: now,
            deleted_at: null,
            created_by: null,
          },
          created_at: now,
          updated_at: now,
          deleted_at: null,
          created_by: null,
        },
      });

      if (relationName === 'model') {
        vehicle.model = undefined as never;
      } else {
        vehicle.model.brand = undefined as never;
      }

      await setup.vehiclesRepository.save(vehicle);

      await expect(setup.vehiclesService.findAll()).resolves.toEqual([]);
      await expect(setup.vehiclesService.findOne(vehicle.id)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    },
  );
});
