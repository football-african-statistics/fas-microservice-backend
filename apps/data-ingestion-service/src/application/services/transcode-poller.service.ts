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
 * Sincroniza el estado de transcodificación por polling: MediaConvert es
 * asíncrono y no notifica al terminar, así que cada intervalo este poller busca
 * los assets todavía en TRANSCODING, consulta el estado real del job en
 * MediaConvert y actualiza el asset a READY/FAILED cuando corresponde.
 *
 * Es la alternativa al event-driven (EventBridge→Lambda), que funciona en
 * cualquier entorno (local o desplegado) sin depender de que AWS alcance al
 * servicio. No-op si MediaConvert no está configurado.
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

  @Interval('transcode-poll', 30_000)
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
