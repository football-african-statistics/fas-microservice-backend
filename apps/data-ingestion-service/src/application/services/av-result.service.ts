import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AvStatus, MediaAssetKind, MediaTranscodeStatus } from '@fas/shared';
import { TranscodeService } from './transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { MEDIA_STATUS_NOTIFIER, MediaStatusNotifier } from '@domain/ports';

/**
 * Lógica única de aplicación del veredicto antivirus a un media asset, usada
 * tanto por el worker event-driven (AvScanEventsWorker, OBS-13) como por el
 * poller de respaldo (AvScanPollerService). Centralizarla evita divergencias:
 * al pasar a CLEAN se dispara el transcode del video; cualquier cambio notifica
 * al cliente por WebSocket. Idempotente: reaplicar el mismo veredicto no cambia
 * el resultado ni relanza el transcode (se exige transcodeStatus=NONE).
 */
@Injectable()
export class AvResultService {
  private readonly logger = new Logger(AvResultService.name);

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly transcodeService: TranscodeService,
    @Inject(MEDIA_STATUS_NOTIFIER)
    private readonly notifier: MediaStatusNotifier,
  ) {}

  /** Aplica CLEAN/INFECTED/ERROR a un asset ya cargado. */
  async apply(
    asset: MediaAssetOrmEntity,
    status: 'CLEAN' | 'INFECTED' | 'ERROR',
    signature?: string,
  ): Promise<void> {
    if (status === 'CLEAN') return this.markClean(asset);
    if (status === 'INFECTED') return this.markInfected(asset, signature);
    // ERROR
    if (asset.avStatus !== AvStatus.ERROR) {
      asset.avStatus = AvStatus.ERROR;
      asset.avScannedAt = new Date();
      await this.repo.save(asset);
      this.logger.warn(`Asset ${asset.id} AV scan ERROR`);
      this.notify(asset);
    }
  }

  /** Busca el asset por su clave S3 y aplica el veredicto. No-op si no existe. */
  async applyByKey(
    s3Key: string,
    status: 'CLEAN' | 'INFECTED' | 'ERROR',
    signature?: string,
  ): Promise<boolean> {
    const asset = await this.repo.findOne({ where: { s3Key } });
    if (!asset) {
      this.logger.warn(`Evento AV para key ${s3Key} sin asset asociado; se descarta`);
      return false;
    }
    await this.apply(asset, status, signature);
    return true;
  }

  private async markClean(asset: MediaAssetOrmEntity): Promise<void> {
    if (asset.avStatus === AvStatus.CLEAN) return; // ya aplicado (idempotente)
    asset.avStatus = AvStatus.CLEAN;
    asset.avScannedAt = new Date();

    // El transcode de video se dispara AQUÍ (tras CLEAN), no al crear el asset.
    if (
      asset.kind === MediaAssetKind.VIDEO &&
      asset.transcodeStatus === MediaTranscodeStatus.NONE &&
      this.transcodeService.isConfigured()
    ) {
      try {
        const destPrefix = `media/${asset.ownerType.toLowerCase()}/${asset.ownerId}/${asset.id}`;
        const { jobId, playbackKey, playbackPrefix } = await this.transcodeService.startHlsJob(
          asset.s3Key,
          destPrefix,
        );
        asset.transcodeStatus = MediaTranscodeStatus.TRANSCODING;
        asset.transcodeJobId = jobId;
        asset.playbackKey = playbackKey;
        asset.playbackPrefix = playbackPrefix;
        this.logger.log(`AV CLEAN → transcode started for video ${asset.id} (job ${jobId})`);
      } catch (err: any) {
        this.logger.warn(`Transcode failed to start after CLEAN for ${asset.id}: ${err.message}`);
      }
    } else {
      this.logger.log(`Asset ${asset.id} AV CLEAN`);
    }

    await this.repo.save(asset);
    this.notify(asset);
  }

  private async markInfected(asset: MediaAssetOrmEntity, signature?: string): Promise<void> {
    if (asset.avStatus === AvStatus.INFECTED) return;
    asset.avStatus = AvStatus.INFECTED;
    asset.avScannedAt = new Date();
    asset.avSignature = signature;
    await this.repo.save(asset);
    this.logger.warn(`Asset ${asset.id} AV INFECTED (${signature ?? 'unknown'}) — quarantined`);
    this.notify(asset);
  }

  private notify(asset: MediaAssetOrmEntity): void {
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
}
