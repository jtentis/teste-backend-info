import { ConflictException, NotFoundException } from '@nestjs/common';
import { getMetadataArgsStorage } from 'typeorm';

import { Brand } from '../src/brands/brand.entity';
import {
  BrandsService,
  InMemoryBrandsRepository,
} from '../src/brands/brands.service';
import { VehicleCacheService } from '../src/cache/vehicle-cache.service';
import { AuthenticatedUser } from '../src/common/interfaces/authenticated-user.interface';
import { CreateVehicleModelDto } from '../src/vehicle-models/dto/create-vehicle-model.dto';
import { VehicleModel } from '../src/vehicle-models/vehicle-model.entity';
import {
  InMemoryVehicleModelsRepository,
  VehicleModelsService,
} from '../src/vehicle-models/vehicle-models.service';

type FakeVehicleModelsRepository = {
  create: jest.Mock;
  find: jest.Mock;
  findOne: jest.Mock;
  save: jest.Mock;
};

describe('VehicleModelsService', () => {
  const currentUser: AuthenticatedUser = {
    id: 'user-id',
    nickname: 'aivacol',
    email: 'admin@aivacol.test',
  };

  function duplicateSqlServerError(constraint: string): Error {
    return Object.assign(
      new Error(
        `Violation of UNIQUE KEY constraint '${constraint}'. Cannot insert duplicate key.`,
      ),
      { number: 2627 },
    );
  }

  function duplicateSqlServerDriverError(constraint: string): Error {
    return Object.assign(new Error('Query failed'), {
      driverError: duplicateSqlServerError(constraint),
    });
  }

  function brand(overrides: Partial<Brand> = {}): Brand {
    return {
      id: 'brand-id',
      name: 'Volvo',
      created_at: new Date('2026-06-05T00:00:00.000Z'),
      updated_at: new Date('2026-06-05T00:00:00.000Z'),
      deleted_at: null,
      created_by: 'user-id',
      ...overrides,
    };
  }

  function vehicleModel(
    overrides: Partial<VehicleModel> = {},
  ): VehicleModel {
    const modelBrand = overrides.brand ?? brand();

    return {
      id: 'model-id',
      name: 'FH',
      brand: modelBrand,
      brand_id: modelBrand.id,
      created_at: new Date('2026-06-05T00:00:00.000Z'),
      updated_at: new Date('2026-06-05T00:00:00.000Z'),
      deleted_at: null,
      created_by: 'user-id',
      ...overrides,
    };
  }

  function repository(
    overrides: Partial<FakeVehicleModelsRepository> = {},
  ): FakeVehicleModelsRepository {
    return {
      create: jest.fn((partial: Partial<VehicleModel>) =>
        vehicleModel(partial),
      ),
      find: jest.fn(async () => []),
      findOne: jest.fn(async () => null),
      save: jest.fn(async (entity: VehicleModel) => entity),
      ...overrides,
    };
  }

  function brandsService(
    repository = new InMemoryBrandsRepository(),
  ): BrandsService {
    return new BrandsService(repository);
  }

  function cacheService(): jest.Mocked<
    Pick<VehicleCacheService, 'invalidateVehicles'>
  > {
    return {
      invalidateVehicles: jest.fn(),
    };
  }

  it('uses models as the database table name', () => {
    const tableMetadata = getMetadataArgsStorage().tables.find(
      (table) => table.target === VehicleModel,
    );

    expect(tableMetadata?.name).toBe('models');
  });

  it('create vehicle model requires an active brand', async () => {
    const service = new VehicleModelsService(
      repository() as never,
      brandsService(),
    );

    const createVehicleModelDto: CreateVehicleModelDto = {
      name: 'FH',
      brand_id: 'd79a6ca1-a2bd-4d4e-996b-a9539e52f926',
    };

    await expect(
      service.create(createVehicleModelDto, currentUser),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returned DTO includes brand summary and created_by', async () => {
    const brandsRepository = new InMemoryBrandsRepository();
    const service = new VehicleModelsService(
      new InMemoryVehicleModelsRepository(),
      brandsService(brandsRepository),
    );
    const activeBrand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );

    const response = await service.create(
      { name: 'FH', brand_id: activeBrand.id },
      currentUser,
    );

    expect(response).toEqual(
      expect.objectContaining({
        name: 'FH',
        created_by: currentUser.id,
        brand: {
          id: activeBrand.id,
          name: 'Volvo',
        },
      }),
    );
  });

  it('list excludes soft-deleted vehicle models', async () => {
    const brandsRepository = new InMemoryBrandsRepository();
    const service = new VehicleModelsService(
      new InMemoryVehicleModelsRepository(),
      brandsService(brandsRepository),
    );
    const activeBrand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );
    const activeModel = await service.create(
      { name: 'FH', brand_id: activeBrand.id },
      currentUser,
    );
    const deletedModel = await service.create(
      { name: 'FM', brand_id: activeBrand.id },
      currentUser,
    );

    await service.remove(deletedModel.id);

    await expect(service.findAll()).resolves.toEqual([
      expect.objectContaining({
        id: activeModel.id,
        name: 'FH',
        deleted_at: null,
      }),
    ]);
  });

  it('duplicate active model name per active brand returns 409', async () => {
    const activeBrand = brand();
    const brandsRepository = new InMemoryBrandsRepository();
    await brandsRepository.save(activeBrand);
    const service = new VehicleModelsService(
      repository({
        findOne: jest.fn(async () =>
          vehicleModel({ name: 'FH', brand: activeBrand }),
        ),
      }) as never,
      brandsService(brandsRepository),
    );

    await expect(
      service.create({ name: 'FH', brand_id: activeBrand.id }, currentUser),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('deleted model name can be reused for the same brand', async () => {
    const brandsRepository = new InMemoryBrandsRepository();
    const service = new VehicleModelsService(
      new InMemoryVehicleModelsRepository(),
      brandsService(brandsRepository),
    );
    const activeBrand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );
    const originalModel = await service.create(
      { name: 'FH', brand_id: activeBrand.id },
      currentUser,
    );

    await service.remove(originalModel.id);

    await expect(
      service.create({ name: 'FH', brand_id: activeBrand.id }, currentUser),
    ).resolves.toEqual(
      expect.objectContaining({
        name: 'FH',
        deleted_at: null,
      }),
    );
  });

  it('maps SQL Server duplicate model save errors to conflict', async () => {
    const activeBrand = brand();
    const brandsRepository = new InMemoryBrandsRepository();
    await brandsRepository.save(activeBrand);
    const service = new VehicleModelsService(
      repository({
        save: jest.fn(async () => {
          throw duplicateSqlServerError('IX_models_active_brand_name');
        }),
      }) as never,
      brandsService(brandsRepository),
    );

    await expect(
      service.create({ name: 'FH', brand_id: activeBrand.id }, currentUser),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      message: 'Active vehicle model name already exists for this brand',
    });
  });

  it('maps nested SQL Server driver duplicate model save errors to conflict', async () => {
    const activeBrand = brand();
    const brandsRepository = new InMemoryBrandsRepository();
    await brandsRepository.save(activeBrand);
    const service = new VehicleModelsService(
      repository({
        save: jest.fn(async () => {
          throw duplicateSqlServerDriverError('IX_models_active_brand_name');
        }),
      }) as never,
      brandsService(brandsRepository),
    );

    await expect(
      service.create({ name: 'FH', brand_id: activeBrand.id }, currentUser),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      message: 'Active vehicle model name already exists for this brand',
    });
  });

  it('invalidates vehicle cache after create, update, and remove', async () => {
    const brandsRepository = new InMemoryBrandsRepository();
    const vehicleModelsRepository = new InMemoryVehicleModelsRepository();
    const cache = cacheService();
    const service = new VehicleModelsService(
      vehicleModelsRepository,
      brandsService(brandsRepository),
      cache as unknown as VehicleCacheService,
    );
    const activeBrand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );

    const createdModel = await service.create(
      { name: 'FH', brand_id: activeBrand.id },
      currentUser,
    );
    await service.update(createdModel.id, { name: 'FM' });
    await service.remove(createdModel.id);

    expect(cache.invalidateVehicles).toHaveBeenCalledTimes(3);
  });

  it('does not fail vehicle model mutations when vehicle cache invalidation fails', async () => {
    const brandsRepository = new InMemoryBrandsRepository();
    const vehicleModelsRepository = new InMemoryVehicleModelsRepository();
    const cache = cacheService();
    cache.invalidateVehicles.mockRejectedValue(new Error('redis down'));
    const service = new VehicleModelsService(
      vehicleModelsRepository,
      brandsService(brandsRepository),
      cache as unknown as VehicleCacheService,
    );
    const activeBrand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );

    await expect(
      service.create({ name: 'FH', brand_id: activeBrand.id }, currentUser),
    ).resolves.toEqual(expect.objectContaining({ name: 'FH' }));
  });
});
