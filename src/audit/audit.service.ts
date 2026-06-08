import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { AuditEvent } from './audit-event.schema';
import { CreateAuditEvent } from './audit-event.type';

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(AuditEvent.name)
    private readonly auditEventModel: Pick<Model<AuditEvent>, 'create' | 'find'>,
  ) {}

  async record(event: CreateAuditEvent): Promise<void> {
    try {
      await this.auditEventModel.create({
        actor_user_id: event.actor?.id,
        actor_nickname: event.actor?.nickname,
        action: event.action,
        resource: event.resource,
        resource_id: event.resource_id,
        status: event.status,
        metadata: event.metadata,
        created_at: new Date(),
      });
    } catch {
      return undefined;
    }
  }

  async listRecent(limit = 20): Promise<AuditEvent[]> {
    try {
      return await this.auditEventModel
        .find()
        .sort({ created_at: -1 })
        .limit(limit)
        .lean<AuditEvent[]>()
        .exec();
    } catch {
      return [];
    }
  }
}
