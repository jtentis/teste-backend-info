import { ConflictException } from '@nestjs/common';

import { Brand } from '../src/brands/brand.entity';
import {
  BrandsService,
  InMemoryBrandsRepository,
} from '../src/brands/brands.service';
import { VehicleCacheService } from '../src/cache/vehicle-cache.service';
import { CreateBrandDto } from '../src/brands/dto/create-brand.dto';
import { AuthenticatedUser } from '../src/common/interfaces/authenticated-user.interface';

type FakeBrandsRepository = {
  create: jest.Mock;
  find: jest.Mock;
  findOne: jest.Mock;
  save: jest.Mock;
};

describe('BrandsService', () => {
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

  function repository(
    overrides: Partial<FakeBrandsRepository> = {},
  ): FakeBrandsRepository {
    return {
      create: jest.fn((partial: Partial<Brand>) => brand(partial)),
      find: jest.fn(async () => []),
      findOne: jest.fn(async () => null),
      save: jest.fn(async (entity: Brand) => entity),
      ...overrides,
    };
  }

  function cacheService(): jest.Mocked<
    Pick<VehicleCacheService, 'invalidateVehicles'>
  > {
    return {
      invalidateVehicles: jest.fn(),
    };
  }

  it('create brand sets created_by from authenticated user', async () => {
    const repo = repository();
    const service = new BrandsService(repo as never);

    const response = await service.create({ name: 'Volvo' }, currentUser);

    expect(repo.create).toHaveBeenCalledWith({
      name: 'Volvo',
      created_by: 'user-id',
      deleted_at: null,
    });
    expect(response).toEqual(
      expect.objectContaining({
        name: 'Volvo',
        created_by: 'user-id',
      }),
    );
  });

  it('list excludes soft-deleted brands', async () => {
    const repository = new InMemoryBrandsRepository();
    const service = new BrandsService(repository);

    const activeBrand = await service.create({ name: 'Volvo' }, currentUser);
    const deletedBrand = await service.create({ name: 'Scania' }, currentUser);

    await service.remove(deletedBrand.id);

    await expect(service.findAll()).resolves.toEqual([
      expect.objectContaining({
        id: activeBrand.id,
        name: 'Volvo',
        deleted_at: null,
      }),
    ]);
  });

  it('duplicate active brand name returns 409', async () => {
    const repo = repository({
      findOne: jest.fn(async () => brand({ name: 'Volvo' })),
    });
    const service = new BrandsService(repo as never);

    const createBrandDto: CreateBrandDto = { name: 'Volvo' };

    await expect(service.create(createBrandDto, currentUser)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('deleted brand name can be reused', async () => {
    const repository = new InMemoryBrandsRepository();
    const service = new BrandsService(repository);
    const originalBrand = await service.create({ name: 'Volvo' }, currentUser);

    await service.remove(originalBrand.id);

    await expect(
      service.create({ name: 'Volvo' }, currentUser),
    ).resolves.toEqual(
      expect.objectContaining({
        name: 'Volvo',
        deleted_at: null,
      }),
    );
  });

  it('maps SQL Server duplicate brand name save errors to conflict', async () => {
    const repo = repository({
      save: jest.fn(async () => {
        throw duplicateSqlServerError('IX_brands_active_name');
      }),
    });
    const service = new BrandsService(repo as never);

    await expect(service.create({ name: 'Volvo' }, currentUser)).rejects.toMatchObject(
      {
        constructor: ConflictException,
        message: 'Active brand name already exists',
      },
    );
  });

  it('invalidates vehicle cache after create, update, and remove', async () => {
    const repository = new InMemoryBrandsRepository();
    const cache = cacheService();
    const service = new BrandsService(
      repository,
      cache as unknown as VehicleCacheService,
    );

    const createdBrand = await service.create({ name: 'Volvo' }, currentUser);
    await service.update(createdBrand.id, { name: 'Volvo Trucks' });
    await service.remove(createdBrand.id);

    expect(cache.invalidateVehicles).toHaveBeenCalledTimes(3);
  });

  it('does not fail brand mutations when vehicle cache invalidation fails', async () => {
    const repository = new InMemoryBrandsRepository();
    const cache = cacheService();
    cache.invalidateVehicles.mockRejectedValue(new Error('redis down'));
    const service = new BrandsService(
      repository,
      cache as unknown as VehicleCacheService,
    );

    await expect(service.create({ name: 'Volvo' }, currentUser)).resolves.toEqual(
      expect.objectContaining({ name: 'Volvo' }),
    );
  });
});
