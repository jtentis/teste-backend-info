import { Controller, Get, Post } from '@nestjs/common';

import { AuditService } from '../audit/audit.service';
import { VehicleCacheService } from '../cache/vehicle-cache.service';
import { RabbitmqService } from '../messaging/rabbitmq.service';

@Controller('debug')
export class DebugController {
  constructor(
    private readonly vehicleCacheService: VehicleCacheService,
    private readonly auditService: AuditService,
    private readonly rabbitmqService: RabbitmqService,
  ) {}

  @Get('cache')
  async getCache(): Promise<
    Array<{
      key: string;
      ttl: number | null;
      kind: 'vehicle_list' | 'vehicle_detail';
      summary: string;
    }>
  > {
    return this.vehicleCacheService.inspectVehicles();
  }

  @Post('cache/clear')
  async clearCache(): Promise<{ message: string }> {
    await this.vehicleCacheService.invalidateVehicles();

    return { message: 'cache de veiculos invalidado' };
  }

  @Get('audit')
  async getAudit(): Promise<
    Array<{
      actorNickname?: string;
      action: string;
      resource: string;
      resourceId?: string;
      status: string;
      createdAt: Date;
      metadata?: Record<string, unknown>;
    }>
  > {
    const items = await this.auditService.listRecent();

    return items.map((item) => ({
      actorNickname: item.actor_nickname,
      action: item.action,
      resource: item.resource,
      resourceId: item.resource_id,
      status: item.status,
      createdAt: item.created_at,
      metadata: item.metadata,
    }));
  }

  @Get('events')
  getEvents(): Array<{
    id: string;
    routingKey: string;
    occurredAt: string;
    payload: Record<string, unknown>;
    status: 'published' | 'skipped';
  }> {
    return this.rabbitmqService.getRecentEvents().map((item) => ({
      id: item.id,
      routingKey: item.routingKey,
      occurredAt: item.occurred_at,
      payload: item.payload,
      status: item.status,
    }));
  }
}
