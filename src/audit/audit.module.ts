import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';

import { AuditEvent, AuditEventSchema } from './audit-event.schema';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';

const isTest = process.env.NODE_ENV === 'test';

const inMemoryAuditEventModelProvider = {
  provide: getModelToken(AuditEvent.name),
  useValue: {
    create: async (event: unknown) => event,
    find: () => ({
      sort: () => ({
        limit: () => ({
          lean: () => ({
            exec: async () => [],
          }),
        }),
      }),
    }),
  },
};

@Module({
  imports: isTest
    ? []
    : [
        MongooseModule.forRoot(process.env.MONGODB_URI ?? ''),
        MongooseModule.forFeature([
          { name: AuditEvent.name, schema: AuditEventSchema },
        ]),
      ],
  providers: [
    ...(isTest ? [inMemoryAuditEventModelProvider] : []),
    AuditService,
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
  exports: [AuditService],
})
export class AuditModule {}
