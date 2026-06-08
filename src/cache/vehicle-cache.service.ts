import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { VehicleResponseDto } from '../vehicles/dto/vehicle-response.dto';
import { VehicleListFilters } from '../vehicles/vehicles.service';
import { CacheKeyBuilder } from './cache-key.builder';

export const CACHE_CLIENT = 'CACHE_CLIENT';

export interface CacheClient {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    mode: 'EX',
    ttlSeconds: number,
  ): Promise<unknown>;
  keys(pattern: string): Promise<string[]>;
  del(...keys: string[]): Promise<unknown>;
  ttl?(key: string): Promise<number>;
}

type CachedVehicleResponse = VehicleResponseDto & {
  created_at: Date | string;
  updated_at: Date | string;
  deleted_at: Date | string | null;
};

@Injectable()
export class VehicleCacheService {
  private readonly ttlSeconds: number;

  constructor(
    @Inject(CACHE_CLIENT) private readonly cacheClient: CacheClient,
    private readonly configService: ConfigService,
  ) {
    this.ttlSeconds = Number(
      this.configService.get<string>('REDIS_VEHICLE_CACHE_TTL_SECONDS') ?? 60,
    );
  }

  async getList(
    filters: VehicleListFilters,
  ): Promise<VehicleResponseDto[] | undefined> {
    return this.get<VehicleResponseDto[]>(
      CacheKeyBuilder.vehicleList(filters),
      (payload) => this.rehydrateVehicleList(payload),
    );
  }

  async setList(
    filters: VehicleListFilters,
    payload: VehicleResponseDto[],
  ): Promise<void> {
    await this.set(CacheKeyBuilder.vehicleList(filters), payload);
  }

  async getById(id: string): Promise<VehicleResponseDto | undefined> {
    return this.get<VehicleResponseDto>(
      CacheKeyBuilder.vehicleById(id),
      (payload) => this.rehydrateVehicle(payload),
    );
  }

  async setById(id: string, payload: VehicleResponseDto): Promise<void> {
    await this.set(CacheKeyBuilder.vehicleById(id), payload);
  }

  async invalidateVehicles(): Promise<void> {
    try {
      const keys = await this.cacheClient.keys('vehicles:*');

      if (keys.length > 0) {
        await this.cacheClient.del(...keys);
      }
    } catch {
      return undefined;
    }
  }

  async inspectVehicles(): Promise<
    Array<{
      key: string;
      ttl: number | null;
      kind: 'vehicle_list' | 'vehicle_detail';
      summary: string;
    }>
  > {
    try {
      const keys = await this.cacheClient.keys('vehicles:*');
      const entries = await Promise.all(
        keys.map(async (key) => {
          const payload = await this.cacheClient.get(key);
          const ttl = this.cacheClient.ttl
            ? await this.cacheClient.ttl(key)
            : null;
          const kind: 'vehicle_list' | 'vehicle_detail' = key.includes(':id:')
            ? 'vehicle_detail'
            : 'vehicle_list';
          const parsed = payload ? JSON.parse(payload) : null;

          return {
            key,
            ttl: ttl !== null && ttl >= 0 ? ttl : null,
            kind,
            summary: Array.isArray(parsed)
              ? `${parsed.length} item(ns)`
              : parsed?.license_plate
                ? `placa ${parsed.license_plate}`
                : 'sem resumo',
          };
        }),
      );

      return entries.sort((left, right) => left.key.localeCompare(right.key));
    } catch {
      return [];
    }
  }

  private async get<T>(
    key: string,
    rehydrate: (payload: unknown) => T,
  ): Promise<T | undefined> {
    try {
      const cachedPayload = await this.cacheClient.get(key);

      if (cachedPayload === null) {
        return undefined;
      }

      return rehydrate(JSON.parse(cachedPayload));
    } catch {
      return undefined;
    }
  }

  private async set(key: string, payload: unknown): Promise<void> {
    try {
      await this.cacheClient.set(
        key,
        JSON.stringify(payload),
        'EX',
        this.ttlSeconds,
      );
    } catch {
      return undefined;
    }
  }

  private rehydrateVehicleList(payload: unknown): VehicleResponseDto[] {
    if (!Array.isArray(payload)) {
      throw new Error('Invalid cached vehicle list payload');
    }

    return payload.map((vehicle) => this.rehydrateVehicle(vehicle));
  }

  private rehydrateVehicle(payload: unknown): VehicleResponseDto {
    const vehicle = payload as CachedVehicleResponse;

    return {
      ...vehicle,
      created_at: new Date(vehicle.created_at),
      updated_at: new Date(vehicle.updated_at),
      deleted_at:
        vehicle.deleted_at === null ? null : new Date(vehicle.deleted_at),
    };
  }
}

@Injectable()
export class RedisCacheClient implements CacheClient, OnModuleDestroy {
  private readonly redis: Redis;

  constructor(configService: ConfigService) {
    this.redis = new Redis({
      host: configService.getOrThrow<string>('REDIS_HOST'),
      port: Number(configService.getOrThrow<string>('REDIS_PORT')),
      password: configService.getOrThrow<string>('REDIS_PASSWORD'),
      connectTimeout: 1000,
      enableOfflineQueue: false,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: null,
    });
  }

  async get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async set(
    key: string,
    value: string,
    mode: 'EX',
    ttlSeconds: number,
  ): Promise<unknown> {
    return this.redis.set(key, value, mode, ttlSeconds);
  }

  async keys(pattern: string): Promise<string[]> {
    return this.redis.keys(pattern);
  }

  async del(...keys: string[]): Promise<unknown> {
    return this.redis.del(...keys);
  }

  async ttl(key: string): Promise<number> {
    return this.redis.ttl(key);
  }

  async onModuleDestroy(): Promise<void> {
    this.redis.disconnect();
  }
}

@Injectable()
export class InMemoryCacheClient implements CacheClient {
  private readonly store = new Map<
    string,
    { value: string; expiresAt: number | null }
  >();

  async get(key: string): Promise<string | null> {
    const entry = this.store.get(key);

    if (!entry) {
      return null;
    }

    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }

    return entry.value;
  }

  async set(
    key: string,
    value: string,
    mode: 'EX',
    ttlSeconds: number,
  ): Promise<unknown> {
    void mode;
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });

    return 'OK';
  }

  async keys(pattern: string): Promise<string[]> {
    const prefix = pattern.endsWith('*') ? pattern.slice(0, -1) : pattern;

    return [...this.store.keys()].filter((key) => key.startsWith(prefix));
  }

  async del(...keys: string[]): Promise<unknown> {
    for (const key of keys) {
      this.store.delete(key);
    }

    return keys.length;
  }

  async ttl(key: string): Promise<number> {
    const entry = this.store.get(key);

    if (!entry) {
      return -2;
    }

    if (entry.expiresAt === null) {
      return -1;
    }

    return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
  }
}
