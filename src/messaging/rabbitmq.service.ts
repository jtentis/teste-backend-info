import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as amqp from 'amqplib';

import {
  DomainEvent,
  DomainEventAction,
  DomainEventResource,
} from './domain-event.type';

@Injectable()
export class RabbitmqService implements OnModuleDestroy {
  private connection?: amqp.ChannelModel;
  private channel?: amqp.Channel;
  private readonly exchange: string;
  private readonly url?: string;
  private readonly recentEvents: Array<
    DomainEvent & { routingKey: string; status: 'published' | 'skipped' }
  > = [];

  constructor(private readonly configService: ConfigService) {
    this.url = this.configService.get<string>('RABBITMQ_URL');
    this.exchange =
      this.configService.get<string>('RABBITMQ_EXCHANGE') ?? 'domain.events';
  }

  async publish<TPayload extends Record<string, unknown>>(
    resource: DomainEventResource,
    action: DomainEventAction,
    payload: TPayload,
  ): Promise<void> {
    const routingKey = `${resource}.${action}`;
    const event: DomainEvent<TPayload> = {
      id: randomUUID(),
      resource,
      action,
      occurred_at: new Date().toISOString(),
      payload,
    };

    try {
      const channel = await this.getChannel();

      if (!channel) {
        this.pushRecentEvent({
          ...event,
          routingKey,
          status: 'skipped',
        });
        return;
      }

      channel.publish(
        this.exchange,
        routingKey,
        Buffer.from(JSON.stringify(event)),
        {
          contentType: 'application/json',
          deliveryMode: 2,
        },
      );

      this.pushRecentEvent({
        ...event,
        routingKey,
        status: 'published',
      });
    } catch {
      return undefined;
    }
  }

  getRecentEvents(): Array<
    DomainEvent & { routingKey: string; status: 'published' | 'skipped' }
  > {
    return [...this.recentEvents].reverse();
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch {
      return undefined;
    }
  }

  private async getChannel(): Promise<amqp.Channel | undefined> {
    if (!this.url) {
      return undefined;
    }

    if (this.channel) {
      return this.channel;
    }

    const connection = await amqp.connect(this.url);
    const channel = await connection.createChannel();

    await channel.assertExchange(this.exchange, 'topic', {
      durable: true,
    });

    this.connection = connection;
    this.channel = channel;

    return this.channel;
  }

  private pushRecentEvent(
    event: DomainEvent & { routingKey: string; status: 'published' | 'skipped' },
  ): void {
    this.recentEvents.push(event);

    if (this.recentEvents.length > 50) {
      this.recentEvents.shift();
    }
  }
}
