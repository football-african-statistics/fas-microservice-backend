import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MediaService, AvStatus } from '@fas/shared';
import { AvResultService } from './av-result.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';

/**
 * Reconciliación de respaldo del veredicto antivirus (OBS-13). El camino
 * principal es event-driven: la Lambda ClamAV publica el resultado en SQS y
 * AvScanEventsWorker lo aplica al instante. Este poller corre con un intervalo
 * largo (5 min) solo para recuperar assets cuyo evento se haya perdido: lee la
 * tag `av-status` de S3 de los assets todavía en PENDING y aplica el veredicto.
 *
 * La lógica de transición (incluido el disparo del transcode tras CLEAN) vive
 * en AvResultService, compartida con el worker.
 */
@Injectable()
export class AvScanPollerService {
  private readonly logger = new Logger(AvScanPollerService.name);
  private running = false;

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly mediaService: MediaService,
    private readonly avResult: AvResultService,
  ) {}

  // Respaldo de reconciliación: 5 min. El tiempo real lo da el worker de eventos.
  @Interval('av-scan-poll', 300_000)
  async poll(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const pending = await this.repo.find({
        where: { avStatus: AvStatus.PENDING },
        take: 50,
      });
      for (const asset of pending) {
        await this.resolveOne(asset).catch((err) =>
          this.logger.warn(`AV poll failed for asset ${asset.id}: ${err.message}`),
        );
      }
    } finally {
      this.running = false;
    }
  }

  private async resolveOne(asset: MediaAssetOrmEntity): Promise<void> {
    let tags: Record<string, string>;
    try {
      tags = await this.mediaService.getObjectTags(asset.s3Key);
    } catch (err: any) {
      // Si el objeto ya no está (movido a cuarentena por la Lambda), es INFECTED.
      if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) {
        await this.avResult.apply(asset, 'INFECTED', 'quarantined');
      }
      return; // tag aún no escrita → sigue PENDING hasta la próxima pasada
    }

    const status = tags['av-status'];
    if (!status || status === 'PENDING') return; // aún sin escanear
    if (status === 'CLEAN' || status === 'INFECTED' || status === 'ERROR') {
      await this.avResult.apply(asset, status, tags['av-signature']);
    }
  }
}
