import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BrandsModule } from './brands/brands.module';
import { CacheModule } from './cache/cache.module';
import { validateEnvironment } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { DebugModule } from './debug/debug.module';
import { HealthModule } from './health/health.module';
import { MessagingModule } from './messaging/messaging.module';
import { SeedService } from './seeds/seed.service';
import { UsersModule } from './users/users.module';
import { VehicleModelsModule } from './vehicle-models/vehicle-models.module';
import { VehiclesModule } from './vehicles/vehicles.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnvironment,
    }),
    DatabaseModule,
    AuditModule,
    CacheModule,
    MessagingModule,
    DebugModule,
    HealthModule,
    UsersModule,
    BrandsModule,
    VehicleModelsModule,
    VehiclesModule,
    AuthModule,
  ],
  providers: [SeedService],
})
export class AppModule {}
