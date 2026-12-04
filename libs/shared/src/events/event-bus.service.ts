import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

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
    const host = this.config.get('REDIS_HOST', 'localhost');
    const port = this.config.get<number>('REDIS_PORT', 6379);

    try {
      this.publisher = new Redis({ host, port, lazyConnect: true, maxRetriesPerRequest: 1 });
      this.subscriber = new Redis({ host, port, lazyConnect: true, maxRetriesPerRequest: 1 });
      await this.publisher.connect();
      await this.subscriber.connect();

      this.subscriber.on('message', (channel, message) => {
        this.handleMessage(channel, message);
      });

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
      this.subscriber?.subscribe(channel);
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
