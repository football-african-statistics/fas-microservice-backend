import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bullmq';

/**
 * Event publisher: despacha eventos de dominio a colas BullMQ.
 * Usado por command handlers después de persistir en PostgreSQL.
 *
 * Flujo: Command → PostgreSQL write → EventPublisher.publish() → Redis queue → Consumer → MongoDB sync
 */
@Injectable()
export class EventPublisher {
  constructor(@InjectQueue('domain-events') private readonly eventsQueue: Queue) {}

  async publish(eventName: string, payload: Record<string, unknown>): Promise<void> {
    await this.eventsQueue.add(eventName, payload, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    });
  }
}
