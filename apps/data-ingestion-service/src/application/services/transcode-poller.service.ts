import { Injectable, Logger } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull } from 'typeorm';
import { MediaTranscodeStatus } from '@fas/shared';
import { TranscodeService } from './transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { MEDIA_STATUS_NOTIFIER, MediaStatusNotifier } from '@domain/ports';

/**
 * Reconciliación de respaldo del estado de transcodificación (OBS-12). El
 * camino principal es event-driven: MediaConvert → EventBridge → SQS →
 * MediaConvertEventsWorker, que actualiza el asset al instante. Este poller
 * corre con un intervalo largo (5 min) solo para recuperar assets cuyo evento
 * se haya perdido (SQS/EventBridge son best-effort / "al menos una vez").
 *
 * Funciona en cualquier entorno (local o desplegado) sin depender de la cola.
 * No-op si MediaConvert no está configurado.
 */
@Injectable()
export class TranscodePollerService {
  private readonly logger = new Logger(TranscodePollerService.name);
  private running = false;

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly transcodeService: TranscodeService,
    @Inject(MEDIA_STATUS_NOTIFIER)
    private readonly notifier: MediaStatusNotifier,
  ) {}

  // Respaldo de reconciliación: 5 min. El tiempo real lo da el worker de eventos.
  @Interval('transcode-poll', 300_000)
  async poll(): Promise<void> {
    if (!this.transcodeService.isConfigured()) return;
    // Evita solapamiento si una pasada tarda más que el intervalo.
    if (this.running) return;
    this.running = true;

    try {
      const pending = await this.repo.find({
        where: {
          transcodeStatus: MediaTranscodeStatus.TRANSCODING,
          transcodeJobId: Not(IsNull()),
        },
        take: 25,
      });
      if (pending.length === 0) return;

      for (const asset of pending) {
        try {
          const status = await this.transcodeService.getJobStatus(asset.transcodeJobId!);
          if (status !== asset.transcodeStatus) {
            asset.transcodeStatus = status;
            await this.repo.save(asset);
            this.logger.log(
              `Asset ${asset.id} transcode → ${status} (job ${asset.transcodeJobId})`,
            );
            void this.notifier.notifyStatus({
              mediaAssetId: asset.id,
              ownerType: asset.ownerType,
              ownerId: asset.ownerId,
              status: asset.status,
              avStatus: asset.avStatus,
              transcodeStatus: asset.transcodeStatus,
              kind: asset.kind,
            });
          }
        } catch (err: any) {
          this.logger.warn(`Poll failed for asset ${asset.id}: ${err.message}`);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
