import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bullmq';

/**
 * Event consumer: procesa eventos de dominio desde la cola.
 * Aquí sincronizas el read model (MongoDB) cuando algo cambia en PostgreSQL.
 *
 * Ejemplo concreto:
 * - Evento "match.finished" → recalcular standings en MongoDB
 * - Evento "player.transferred" → actualizar perfil del jugador en read model
 */
@Processor('domain-events')
export class EventConsumer {
  @Process('*')
  async handleEvent(job: Job<Record<string, unknown>>): Promise<void> {
    const { name, data } = job;

    switch (name) {
      // case 'match.finished':
      //   await this.syncStandings(data);
      //   break;
      // case 'player.created':
      //   await this.syncPlayerReadModel(data);
      //   break;
      default:
        console.log(`[EventConsumer] Unhandled event: ${name}`, data);
    }
  }
}
