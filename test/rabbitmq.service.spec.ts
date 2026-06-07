import * as amqp from 'amqplib';
import { ConfigService } from '@nestjs/config';

import { RabbitmqService } from '../src/messaging/rabbitmq.service';

jest.mock('amqplib', () => ({
  connect: jest.fn(),
}));

describe('RabbitmqService', () => {
  const publish = jest.fn();
  const assertExchange = jest.fn();
  const closeChannel = jest.fn();
  const closeConnection = jest.fn();

  function config(values: Record<string, string | undefined>): ConfigService {
    return {
      get: jest.fn((key: string) => values[key]),
    } as unknown as ConfigService;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    assertExchange.mockResolvedValue(undefined);
    closeChannel.mockResolvedValue(undefined);
    closeConnection.mockResolvedValue(undefined);
    (amqp.connect as jest.Mock).mockResolvedValue({
      createChannel: jest.fn(async () => ({
        assertExchange,
        publish,
        close: closeChannel,
      })),
      close: closeConnection,
    });
  });

  it('publishes JSON domain events to a durable topic exchange', async () => {
    const service = new RabbitmqService(
      config({
        RABBITMQ_URL: 'amqp://rabbitmq:5672',
        RABBITMQ_EXCHANGE: 'fleet.domain.events',
      }),
    );

    await service.publish('brand', 'created', { id: 'brand-id' });

    expect(amqp.connect).toHaveBeenCalledWith('amqp://rabbitmq:5672');
    expect(assertExchange).toHaveBeenCalledWith(
      'fleet.domain.events',
      'topic',
      { durable: true },
    );
    expect(publish).toHaveBeenCalledWith(
      'fleet.domain.events',
      'brand.created',
      expect.any(Buffer),
      {
        contentType: 'application/json',
        deliveryMode: 2,
      },
    );

    const body = JSON.parse(
      (publish.mock.calls[0][2] as Buffer).toString('utf8'),
    ) as Record<string, unknown>;

    expect(body).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        resource: 'brand',
        action: 'created',
        occurred_at: expect.any(String),
        payload: { id: 'brand-id' },
      }),
    );
  });

  it('does not connect when RABBITMQ_URL is not configured', async () => {
    const service = new RabbitmqService(config({}));

    await expect(
      service.publish('vehicle', 'deleted', { id: 'vehicle-id' }),
    ).resolves.toBeUndefined();

    expect(amqp.connect).not.toHaveBeenCalled();
  });

  it('fails open when RabbitMQ connection fails', async () => {
    (amqp.connect as jest.Mock).mockRejectedValue(new Error('broker down'));
    const service = new RabbitmqService(
      config({ RABBITMQ_URL: 'amqp://rabbitmq:5672' }),
    );

    await expect(
      service.publish('vehicle_model', 'updated', { id: 'model-id' }),
    ).resolves.toBeUndefined();
  });
});
