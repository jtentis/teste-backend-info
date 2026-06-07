import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';

export enum AuditStatus {
  SUCCESS = 'success',
  FAILURE = 'failure',
}

export interface AuditActor {
  id?: string;
  nickname?: string;
}

export interface CreateAuditEvent {
  action: string;
  actor?: AuthenticatedUser | AuditActor;
  resource: string;
  resource_id?: string;
  status: AuditStatus;
  metadata?: Record<string, unknown>;
}
