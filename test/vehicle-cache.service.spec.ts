import { ConfigService } from '@nestjs/config';

import {
  CACHE_CLIENT,
  CacheClient,
  RedisCacheClient,
  VehicleCacheService,
} from '../src/cache/vehicle-cache.service';
import { CacheKeyBuilder } from '../src/cache/cache-key.builder';
import Redis from 'ioredis';

jest.mock('ioredis', () => jest.fn());

describe('VehicleCacheService', () => {
  function service(ttlSeconds = '47'): {
    cacheClient: jest.Mocked<CacheClient>;
    vehicleCacheService: VehicleCacheService;
  } {
    const cacheClient: jest.Mocked<CacheClient> = {
      get: jest.fn(),
      set: jest.fn(),
      keys: jest.fn(),
      del: jest.fn(),
    };
    const configService = {
      get: jest.fn((key: string) =>
        key === 'REDIS_VEHICLE_CACHE_TTL_SECONDS' ? ttlSeconds : undefined,
      ),
    } as unknown as ConfigService;

    return {
      cacheClient,
      vehicleCacheService: new VehicleCacheService(
        cacheClient,
        configService,
      ),
    };
  }

  it('builds stable vehicle list keys regardless of filter key order', () => {
    expect(
      CacheKeyBuilder.vehicleList({
        year: 2025,
        brand_id: 'brand-id',
        model_id: 'model-id',
      }),
    ).toBe(
      CacheKeyBuilder.vehicleList({
        model_id: 'model-id',
        brand_id: 'brand-id',
        year: 2025,
      }),
    );
    expect(
      CacheKeyBuilder.vehicleList({
        year: 2025,
        brand_id: 'brand-id',
        model_id: 'model-id',
      }),
    ).toBe(
      'vehicles:list:{"brand_id":"brand-id","model_id":"model-id","year":2025}',
    );
  });

  it('writes vehicle list payloads with configured TTL', async () => {
    const { cacheClient, vehicleCacheService } = service('123');
    const now = new Date('2026-06-05T12:00:00.000Z');
    const payload = [
      {
        id: 'vehicle-id',
        license_plate: 'ABC1D23',
        chassis: '9BWZZZ377VT004251',
        renavam: '12345678901',
        year: 2025,
        model_id: 'model-id',
        model: {
          id: 'model-id',
          name: 'FH',
          brand: {
            id: 'brand-id',
            name: 'Volvo',
          },
        },
        created_at: now,
        updated_at: now,
        deleted_at: null,
        created_by: 'user-id',
      },
    ];

    await vehicleCacheService.setList({ year: 2025 }, payload);

    expect(cacheClient.set).toHaveBeenCalledWith(
      'vehicles:list:{"year":2025}',
      JSON.stringify(payload),
      'EX',
      123,
    );
  });

  it('fails open when Redis read and write operations fail', async () => {
    const { cacheClient, vehicleCacheService } = service();
    cacheClient.get.mockRejectedValue(new Error('redis down'));
    cacheClient.set.mockRejectedValue(new Error('redis down'));

    await expect(vehicleCacheService.getList({})).resolves.toBeUndefined();
    await expect(vehicleCacheService.setList({}, [])).resolves.toBeUndefined();
  });

  it('fails open when cached list payload is malformed', async () => {
    const { cacheClient, vehicleCacheService } = service();
    cacheClient.get.mockResolvedValue(JSON.stringify({ id: 'not-a-list' }));

    await expect(vehicleCacheService.getList({})).resolves.toBeUndefined();
  });

  it('invalidates all vehicle cache keys', async () => {
    const { cacheClient, vehicleCacheService } = service();
    cacheClient.keys.mockResolvedValue([
      'vehicles:list:{}',
      'vehicles:id:vehicle-id',
    ]);

    await vehicleCacheService.invalidateVehicles();

    expect(cacheClient.keys).toHaveBeenCalledWith('vehicles:*');
    expect(cacheClient.del).toHaveBeenCalledWith(
      'vehicles:list:{}',
      'vehicles:id:vehicle-id',
    );
  });

  it('configures Redis without background reconnect retries', () => {
    const redisConstructor = Redis as unknown as jest.Mock;
    redisConstructor.mockClear();
    const configService = {
      getOrThrow: jest.fn((key: string) => {
        const values: Record<string, string> = {
          REDIS_HOST: 'localhost',
          REDIS_PORT: '6379',
          REDIS_PASSWORD: 'secret',
        };

        return values[key];
      }),
    } as unknown as ConfigService;

    new RedisCacheClient(configService);

    expect(redisConstructor).toHaveBeenCalledWith(
      expect.objectContaining({
        retryStrategy: null,
      }),
    );
  });

  it('exposes the injectable cache client token', () => {
    expect(CACHE_CLIENT).toBe('CACHE_CLIENT');
  });
});
