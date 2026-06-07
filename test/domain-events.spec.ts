import {
  BrandsService,
  InMemoryBrandsRepository,
} from '../src/brands/brands.service';
import { AuthenticatedUser } from '../src/common/interfaces/authenticated-user.interface';
import { RabbitmqService } from '../src/messaging/rabbitmq.service';
import {
  InMemoryVehicleModelsRepository,
  VehicleModelsService,
} from '../src/vehicle-models/vehicle-models.service';
import {
  InMemoryVehiclesRepository,
  VehiclesService,
} from '../src/vehicles/vehicles.service';

describe('Domain events', () => {
  const currentUser: AuthenticatedUser = {
    id: 'user-id',
    nickname: 'aivacol',
    email: 'admin@aivacol.test',
  };

  function publisher(): jest.Mocked<Pick<RabbitmqService, 'publish'>> {
    return {
      publish: jest.fn(),
    };
  }

  it('publishes brand create, update, and delete events after mutation', async () => {
    const rabbitmq = publisher();
    const service = new BrandsService(
      new InMemoryBrandsRepository(),
      undefined,
      rabbitmq as unknown as RabbitmqService,
    );

    const createdBrand = await service.create({ name: 'Volvo' }, currentUser);
    await service.update(createdBrand.id, { name: 'Volvo Trucks' });
    await service.remove(createdBrand.id);

    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      1,
      'brand',
      'created',
      expect.objectContaining({ id: createdBrand.id, name: 'Volvo' }),
    );
    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      2,
      'brand',
      'updated',
      expect.objectContaining({ id: createdBrand.id, name: 'Volvo Trucks' }),
    );
    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      3,
      'brand',
      'deleted',
        expect.objectContaining({
          id: createdBrand.id,
          deleted_at: expect.any(String),
        }),
    );
  });

  it('publishes vehicle model create, update, and delete events after mutation', async () => {
    const rabbitmq = publisher();
    const brandsRepository = new InMemoryBrandsRepository();
    const brandsService = new BrandsService(brandsRepository);
    const activeBrand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );
    const service = new VehicleModelsService(
      new InMemoryVehicleModelsRepository(),
      brandsService,
      undefined,
      rabbitmq as unknown as RabbitmqService,
    );

    const createdModel = await service.create(
      { name: 'FH', brand_id: activeBrand.id },
      currentUser,
    );
    await service.update(createdModel.id, { name: 'FM' });
    await service.remove(createdModel.id);

    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      1,
      'vehicle_model',
      'created',
      expect.objectContaining({ id: createdModel.id, name: 'FH' }),
    );
    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      2,
      'vehicle_model',
      'updated',
      expect.objectContaining({ id: createdModel.id, name: 'FM' }),
    );
    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      3,
      'vehicle_model',
      'deleted',
        expect.objectContaining({
          id: createdModel.id,
          deleted_at: expect.any(String),
        }),
    );
  });

  it('publishes vehicle create, update, and delete events after mutation', async () => {
    const rabbitmq = publisher();
    const brandsRepository = new InMemoryBrandsRepository();
    const brandsService = new BrandsService(brandsRepository);
    const vehicleModelsService = new VehicleModelsService(
      new InMemoryVehicleModelsRepository(),
      brandsService,
    );
    const activeBrand = await brandsRepository.save(
      brandsRepository.create({ name: 'Volvo' }),
    );
    const activeModel = await vehicleModelsService.create(
      { name: 'FH', brand_id: activeBrand.id },
      currentUser,
    );
    const service = new VehiclesService(
      new InMemoryVehiclesRepository(),
      vehicleModelsService,
      undefined,
      rabbitmq as unknown as RabbitmqService,
    );

    const createdVehicle = await service.create(
      {
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: activeModel.id,
      },
      currentUser,
    );
    await service.update(createdVehicle.id, { year: 2026 });
    await service.remove(createdVehicle.id);

    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      1,
      'vehicle',
      'created',
      expect.objectContaining({ id: createdVehicle.id, year: 2025 }),
    );
    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      2,
      'vehicle',
      'updated',
      expect.objectContaining({ id: createdVehicle.id, year: 2026 }),
    );
    expect(rabbitmq.publish).toHaveBeenNthCalledWith(
      3,
      'vehicle',
      'deleted',
        expect.objectContaining({
          id: createdVehicle.id,
          deleted_at: expect.any(String),
        }),
    );
  });

  it('does not fail mutations when event publishing fails', async () => {
    const rabbitmq = publisher();
    rabbitmq.publish.mockRejectedValue(new Error('broker down'));
    const service = new BrandsService(
      new InMemoryBrandsRepository(),
      undefined,
      rabbitmq as unknown as RabbitmqService,
    );

    await expect(service.create({ name: 'Volvo' }, currentUser)).resolves.toEqual(
      expect.objectContaining({ name: 'Volvo' }),
    );
  });
});
