import {
  BrandsService,
  InMemoryBrandsRepository,
} from '../src/brands/brands.service';
import { VehicleCacheService } from '../src/cache/vehicle-cache.service';
import { AuthenticatedUser } from '../src/common/interfaces/authenticated-user.interface';
import {
  InMemoryVehicleModelsRepository,
  VehicleModelsService,
} from '../src/vehicle-models/vehicle-models.service';
import {
  InMemoryVehiclesRepository,
  VehiclesService,
} from '../src/vehicles/vehicles.service';

describe('Vehicles cache (e2e)', () => {
  const currentUser: AuthenticatedUser = {
    id: 'user-id',
    nickname: 'aivacol',
    email: 'admin@aivacol.test',
  };

  function cacheService(): jest.Mocked<VehicleCacheService> {
    return {
      getList: jest.fn(),
      setList: jest.fn(),
      getById: jest.fn(),
      setById: jest.fn(),
      invalidateVehicles: jest.fn(),
    } as unknown as jest.Mocked<VehicleCacheService>;
  }

  async function setup(): Promise<{
    cache: jest.Mocked<VehicleCacheService>;
    modelId: string;
    vehiclesRepository: InMemoryVehiclesRepository;
    vehiclesService: VehiclesService;
  }> {
    const brandsRepository = new InMemoryBrandsRepository();
    const brandsService = new BrandsService(brandsRepository);
    const vehicleModelsRepository = new InMemoryVehicleModelsRepository();
    const vehicleModelsService = new VehicleModelsService(
      vehicleModelsRepository,
      brandsService,
    );
    const vehiclesRepository = new InMemoryVehiclesRepository();
    const cache = cacheService();
    const vehiclesService = new VehiclesService(
      vehiclesRepository,
      vehicleModelsService,
      cache,
    );

    const brand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );
    const model = await vehicleModelsService.create(
      { name: 'FH', brand_id: brand.id },
      currentUser,
    );

    return {
      cache,
      modelId: model.id,
      vehiclesRepository,
      vehiclesService,
    };
  }

  async function createVehicle(
    vehiclesService: VehiclesService,
    modelId: string,
    licensePlate = 'ABC1D23',
  ) {
    return vehiclesService.create(
      {
        license_plate: licensePlate,
        chassis: `9BWZZZ377VT${licensePlate.replace(/\D/g, '').padEnd(6, '0')}`,
        renavam: licensePlate.replace(/\D/g, '').padEnd(11, '0'),
        year: 2025,
        model_id: modelId,
      },
      currentUser,
    );
  }

  it('first vehicle list query hits repository and writes cache key', async () => {
    const { cache, modelId, vehiclesRepository, vehiclesService } =
      await setup();
    await createVehicle(vehiclesService, modelId);
    cache.invalidateVehicles.mockClear();
    const findSpy = jest.spyOn(vehiclesRepository, 'find');

    await expect(
      vehiclesService.findAll({ year: 2025, model_id: modelId }),
    ).resolves.toHaveLength(1);

    expect(findSpy).toHaveBeenCalledTimes(1);
    expect(cache.getList).toHaveBeenCalledWith({
      year: 2025,
      model_id: modelId,
    });
    expect(cache.setList).toHaveBeenCalledWith(
      { year: 2025, model_id: modelId },
      expect.arrayContaining([
        expect.objectContaining({ license_plate: 'ABC1D23' }),
      ]),
    );
  });

  it('second same vehicle list query reads cache without hitting repository', async () => {
    const { cache, modelId, vehiclesRepository, vehiclesService } =
      await setup();
    const vehicle = await createVehicle(vehiclesService, modelId);
    cache.getList.mockResolvedValueOnce(undefined).mockResolvedValueOnce([
      vehicle,
    ]);
    const findSpy = jest.spyOn(vehiclesRepository, 'find');

    await vehiclesService.findAll({ model_id: modelId, year: 2025 });
    const secondResult = await vehiclesService.findAll({
      year: 2025,
      model_id: modelId,
    });

    expect(findSpy).toHaveBeenCalledTimes(1);
    expect(secondResult).toEqual([vehicle]);
    expect(cache.setList).toHaveBeenCalledTimes(1);
  });

  it('vehicle read by id uses cache without caching 404 responses', async () => {
    const { cache, modelId, vehiclesRepository, vehiclesService } =
      await setup();
    const vehicle = await createVehicle(vehiclesService, modelId);
    cache.getById.mockResolvedValueOnce(vehicle);
    const findOneSpy = jest.spyOn(vehiclesRepository, 'findOne');

    await expect(vehiclesService.findOne(vehicle.id)).resolves.toEqual(vehicle);
    await expect(vehiclesService.findOne('missing-id')).rejects.toThrow(
      'Vehicle not found',
    );

    expect(findOneSpy).toHaveBeenCalledTimes(1);
    expect(cache.setById).not.toHaveBeenCalled();
  });

  it('create, update, and remove invalidate vehicle cache', async () => {
    const { cache, modelId, vehiclesService } = await setup();

    const vehicle = await createVehicle(vehiclesService, modelId);
    expect(cache.invalidateVehicles).toHaveBeenCalledTimes(1);

    await vehiclesService.update(vehicle.id, { license_plate: 'DEF4G56' });
    await vehiclesService.remove(vehicle.id);

    expect(cache.invalidateVehicles).toHaveBeenCalledTimes(3);
  });

  it('brand create, update, and remove invalidate vehicle cache', async () => {
    const brandsRepository = new InMemoryBrandsRepository();
    const cache = cacheService();
    const brandsService = new BrandsService(
      brandsRepository,
      cache as unknown as VehicleCacheService,
    );

    const brand = await brandsService.create({ name: 'Volvo' }, currentUser);
    await brandsService.update(brand.id, { name: 'Volvo Trucks' });
    await brandsService.remove(brand.id);

    expect(cache.invalidateVehicles).toHaveBeenCalledTimes(3);
  });

  it('vehicle model create, update, and remove invalidate vehicle cache', async () => {
    const brandsRepository = new InMemoryBrandsRepository();
    const vehicleModelsRepository = new InMemoryVehicleModelsRepository();
    const cache = cacheService();
    const vehicleModelsService = new VehicleModelsService(
      vehicleModelsRepository,
      new BrandsService(brandsRepository),
      cache as unknown as VehicleCacheService,
    );
    const brand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );

    const model = await vehicleModelsService.create(
      { name: 'FH', brand_id: brand.id },
      currentUser,
    );
    await vehicleModelsService.update(model.id, { name: 'FM' });
    await vehicleModelsService.remove(model.id);

    expect(cache.invalidateVehicles).toHaveBeenCalledTimes(3);
  });
});
