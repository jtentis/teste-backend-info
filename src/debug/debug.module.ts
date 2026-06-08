import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { CacheModule } from '../cache/cache.module';
import { MessagingModule } from '../messaging/messaging.module';
import { DebugController } from './debug.controller';

@Module({
  imports: [AuditModule, CacheModule, MessagingModule],
  controllers: [DebugController],
})
export class DebugModule {}
