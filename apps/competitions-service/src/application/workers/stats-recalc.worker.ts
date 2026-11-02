import {
  Injectable,
  Logger,
  Inject,
  Optional,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import { StandingsService } from '@application/services/standings.service';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import { StandingsNotifier, STANDINGS_NOTIFIER } from '@domain/ports/standings-notifier.interface';

export const STATS_RECALC_QUEUE = 'stats-recalc';

export interface StatsRecalcJobData {
  competitionId: string;
  requestedBy?: string;
}

/**
 * Worker BullMQ que ejecuta el recálculo de estadísticas de una competición de
 * forma asíncrona (FP-55). La mutación del admin solo encola el job; aquí se
 * recalculan todas las stages (que a su vez emiten su notificación realtime de
 * standings) y al terminar se emite una notificación final a nivel competición
 * para avisar al operador de que el recálculo concluyó.
 *
 * Asíncrono a propósito: un recálculo masivo tras una importación no debe
 * bloquear el request HTTP; BullMQ además da reintentos con backoff.
 */
@Injectable()
export class StatsRecalcWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StatsRecalcWorker.name);
  private worker!: Worker;

  constructor(
    private readonly config: ConfigService,
    private readonly standingsService: StandingsService,
    private readonly playerStatsDerivation: PlayerStatsDerivationService,
    @Optional()
    @Inject(STANDINGS_NOTIFIER)
    private readonly standingsNotifier?: StandingsNotifier,
  ) {}

  onModuleInit() {
    const host = this.config.get('REDIS_HOST', 'localhost');
    const port = this.config.get<number>('REDIS_PORT', 6379);

    this.worker = new Worker<StatsRecalcJobData>(STATS_RECALC_QUEUE, (job) => this.process(job), {
      connection: { host, port },
      concurrency: 1,
    });

    this.worker.on('failed', (job, err) => {
      this.logger.error(`Stats recalc job ${job?.id} failed: ${err.message}`);
    });

    this.logger.log('Stats Recalc Worker started');
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }

  private async process(job: Job<StatsRecalcJobData>): Promise<void> {
    const { competitionId, requestedBy } = job.data;
    this.logger.log(
      `Recalculating stats for competition ${competitionId}` +
        (requestedBy ? ` (requested by ${requestedBy})` : ''),
    );

    // 1. Re-deriva las stats individuales de todos los matches (goals/assists/
    //    cards/minutes desde eventos+alineaciones).
    await this.playerStatsDerivation.deriveForCompetition(competitionId);
    // 2. Recalcula la tabla de posiciones de todas las stages.
    const stages = await this.standingsService.recalculateCompetition(competitionId);

    // Notificación final de cierre: avisa al operador de que el recálculo de la
    // competición terminó (cada stage ya emitió su propia actualización).
    if (this.standingsNotifier) {
      await this.standingsNotifier.notifyStandingsUpdated({ competitionId });
    }

    this.logger.log(`Stats recalc done for competition ${competitionId}: ${stages} stage(s)`);
  }
}
