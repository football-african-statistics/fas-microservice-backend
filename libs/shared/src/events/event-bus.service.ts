import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { redisConnectionOptions } from '../redis/redis-connection';

export interface DomainEvent {
  type: string;
  payload: Record<string, any>;
  timestamp: string;
  source: string;
}

export type EventHandler = (event: DomainEvent) => Promise<void>;

@Injectable()
export class EventBusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventBusService.name);
  private publisher: Redis | null = null;
  private subscriber: Redis | null = null;
  private handlers = new Map<string, EventHandler[]>();

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const conn = redisConnectionOptions(this.config);

    try {
      this.publisher = new Redis({ ...conn, lazyConnect: true, maxRetriesPerRequest: 1 });
      this.subscriber = new Redis({ ...conn, lazyConnect: true, maxRetriesPerRequest: 1 });
      await this.publisher.connect();
      await this.subscriber.connect();

      this.subscriber.on('message', (channel, message) => {
        this.handleMessage(channel, message);
      });
      // Restore channels both on the initial connection and after any
      // automatic reconnect: ioredis does not resubscribe by itself.
      this.subscriber.on('ready', () => {
        for (const type of this.handlers.keys()) {
          void this.subscriber?.subscribe(`fas:events:${type}`).catch(() => undefined);
        }
      });
      // Handlers may have been registered before the Redis connection finished
      // (Nest calls onModuleInit on all providers in the same tick). Restore
      // their subscriptions so an event is never silently dropped.
      for (const type of this.handlers.keys()) {
        await this.subscriber.subscribe(`fas:events:${type}`);
      }

      this.logger.log('EventBus connected to Redis');
    } catch {
      this.logger.warn('EventBus: Redis not available, events will be logged only');
    }
  }

  async onModuleDestroy() {
    await this.publisher?.quit();
    await this.subscriber?.quit();
  }

  async publish(type: string, payload: Record<string, any>, source: string): Promise<void> {
    const event: DomainEvent = {
      type,
      payload,
      timestamp: new Date().toISOString(),
      source,
    };

    if (this.publisher) {
      await this.publisher.publish(`fas:events:${type}`, JSON.stringify(event));
      this.logger.debug(`Event published: ${type}`);
    } else {
      this.logger.warn(`Event not published (no Redis): ${type} → ${JSON.stringify(payload)}`);
    }
  }

  subscribe(type: string, handler: EventHandler): void {
    const channel = `fas:events:${type}`;

    if (!this.handlers.has(type)) {
      this.handlers.set(type, []);
      // Subscriber may still be connecting; onModuleInit re-subscribes all
      // registered channels once the connection is ready.
      void this.subscriber?.subscribe(channel).catch(() => undefined);
    }

    this.handlers.get(type)!.push(handler);
    this.logger.log(`Subscribed to event: ${type}`);
  }

  private async handleMessage(channel: string, message: string) {
    try {
      const event: DomainEvent = JSON.parse(message);
      const handlers = this.handlers.get(event.type) || [];

      for (const handler of handlers) {
        await handler(event);
      }
    } catch (error: any) {
      this.logger.error(`Error handling event on ${channel}: ${error.message}`);
    }
  }
}
