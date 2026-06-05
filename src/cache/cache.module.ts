import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import {
  CACHE_CLIENT,
  InMemoryCacheClient,
  RedisCacheClient,
  VehicleCacheService,
} from './vehicle-cache.service';

const cacheClientProvider =
  process.env.NODE_ENV === 'test'
    ? {
        provide: CACHE_CLIENT,
        useClass: InMemoryCacheClient,
      }
    : {
        provide: CACHE_CLIENT,
        inject: [ConfigService],
        useFactory: (configService: ConfigService): RedisCacheClient =>
          new RedisCacheClient(configService),
      };

@Global()
@Module({
  imports: [ConfigModule],
  providers: [cacheClientProvider, VehicleCacheService],
  exports: [VehicleCacheService],
})
export class CacheModule {}
