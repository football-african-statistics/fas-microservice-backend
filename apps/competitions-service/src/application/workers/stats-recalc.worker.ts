import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import { StandingsService } from '@application/services/standings.service';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import { redisConnectionOptions } from '@fas/shared';

export const STATS_RECALC_QUEUE = 'stats-recalc';

export interface StatsRecalcJobData {
  competitionId: string;
  requestedBy?: string;
}

/**
 * Worker BullMQ que ejecuta el recálculo de estadísticas de una competición de
 * forma asíncrona (FP-55). La mutación del admin solo encola el job; aquí se
 * recalculan todas las stages (que a su vez emiten su notificación realtime de
 * standings por stage).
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
  ) {}

  onModuleInit() {
    const conn = redisConnectionOptions(this.config);

    this.worker = new Worker<StatsRecalcJobData>(STATS_RECALC_QUEUE, (job) => this.process(job), {
      connection: conn,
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

    // Cada stage ya emitió su propia notificación con stageId. Un evento final
    // sin stageId no sería entregado por el filtro de standingsUpdated y solo
    // generaría ruido en el canal.
    this.logger.log(`Stats recalc done for competition ${competitionId}: ${stages} stage(s)`);
  }
}
