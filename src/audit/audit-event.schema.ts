import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

import { AuditStatus } from './audit-event.type';

export type AuditEventDocument = HydratedDocument<AuditEvent>;

@Schema({ collection: 'audit_events' })
export class AuditEvent {
  @Prop()
  actor_user_id?: string;

  @Prop()
  actor_nickname?: string;

  @Prop({ required: true })
  action!: string;

  @Prop({ required: true })
  resource!: string;

  @Prop()
  resource_id?: string;

  @Prop({ required: true, enum: AuditStatus })
  status!: AuditStatus;

  @Prop({ type: Object })
  metadata?: Record<string, unknown>;

  @Prop({ required: true })
  created_at!: Date;
}

export const AuditEventSchema = SchemaFactory.createForClass(AuditEvent);
