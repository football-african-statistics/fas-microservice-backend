jest.mock('ioredis', () => {
  class MockRedis {
    static instances: MockRedis[] = [];
    handlers = new Map<string, (...args: any[]) => void>();
    subscribed: string[] = [];
    published: Array<{ channel: string; message: string }> = [];

    constructor() {
      MockRedis.instances.push(this);
    }
    async connect() {}
    async quit() {}
    on(event: string, handler: (...args: any[]) => void) {
      this.handlers.set(event, handler);
    }
    async subscribe(channel: string) {
      this.subscribed.push(channel);
    }
    async publish(channel: string, message: string) {
      this.published.push({ channel, message });
      return 1;
    }
  }
  return { __esModule: true, default: MockRedis };
});

import Redis from 'ioredis';
import { EventBusService } from './event-bus.service';

const MockRedis = Redis as unknown as {
  instances: Array<{
    handlers: Map<string, (...args: any[]) => void>;
    subscribed: string[];
    published: Array<{ channel: string; message: string }>;
  }>;
};

describe('EventBusService', () => {
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'REDIS_HOST') return 'localhost';
      if (key === 'REDIS_PORT') return 6379;
      return undefined;
    }),
  };

  beforeEach(() => {
    MockRedis.instances = [];
    jest.clearAllMocks();
  });

  it('re-subscribes registered handlers when Redis reconnects', async () => {
    const service = new EventBusService(config as any);
    service.subscribe('goal.scored', jest.fn());
    await service.onModuleInit();

    const subscriber = MockRedis.instances[1];
    expect(subscriber.subscribed).toContain('fas:events:goal.scored');

    subscriber.subscribed = [];
    subscriber.handlers.get('ready')?.();

    expect(subscriber.subscribed).toContain('fas:events:goal.scored');
  });

  it('delivers published events to the registered handler', async () => {
    const service = new EventBusService(config as any);
    const handler = jest.fn();
    service.subscribe('match.finished', handler);
    await service.onModuleInit();

    const subscriber = MockRedis.instances[1];
    const event = {
      type: 'match.finished',
      payload: { matchId: 'm-1' },
      timestamp: new Date().toISOString(),
      source: 'competitions-service',
    };
    await subscriber.handlers.get('message')?.('fas:events:match.finished', JSON.stringify(event));

    expect(handler).toHaveBeenCalledWith(event);
  });
});
