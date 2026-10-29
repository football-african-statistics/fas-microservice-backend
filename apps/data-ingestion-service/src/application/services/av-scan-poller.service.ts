import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Inject } from '@nestjs/common';
import { MediaService, AvStatus, MediaAssetKind, MediaTranscodeStatus } from '@fas/shared';
import { TranscodeService } from './transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { MEDIA_STATUS_NOTIFIER, MediaStatusNotifier } from '@domain/ports';

/**
 * Sincroniza el veredicto antivirus por polling. El escaneo lo hace una Lambda
 * (ClamAV) disparada al subir el objeto a S3, que escribe una tag `av-status`
 * (CLEAN/INFECTED/ERROR) y, si está infectado, mueve el objeto a cuarentena.
 *
 * Como la subida es presigned (el backend no ve los bytes) y el escaneo es
 * asíncrono, este poller lee la tag de los assets todavía en avStatus=PENDING y
 * refleja el resultado en la BD. Al pasar a CLEAN, DISPARA el transcode de los
 * videos: el transcode ya NO se lanza al crear el asset, sino aquí, para no
 * procesar contenido no escaneado.
 *
 * No-op si CloudFront/MediaConvert no está configurado para transcode, pero el
 * seguimiento del AV siempre corre. Tolerante a infra ausente: si la Lambda no
 * existe, los objetos nunca tendrán tag y quedarán PENDING (no se publican).
 */
@Injectable()
export class AvScanPollerService {
  private readonly logger = new Logger(AvScanPollerService.name);
  private running = false;

  constructor(
    @InjectRepository(MediaAssetOrmEntity)
    private readonly repo: Repository<MediaAssetOrmEntity>,
    private readonly mediaService: MediaService,
    private readonly transcodeService: TranscodeService,
    @Inject(MEDIA_STATUS_NOTIFIER)
    private readonly notifier: MediaStatusNotifier,
  ) {}

  @Interval('av-scan-poll', 20_000)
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
        await this.markInfected(asset, 'quarantined');
      }
      return; // tag aún no escrita → sigue PENDING hasta la próxima pasada
    }

    const status = tags['av-status'];
    if (!status || status === 'PENDING') return; // aún sin escanear

    if (status === 'CLEAN') {
      await this.markClean(asset);
    } else if (status === 'INFECTED') {
      await this.markInfected(asset, tags['av-signature']);
    } else if (status === 'ERROR') {
      asset.avStatus = AvStatus.ERROR;
      asset.avScannedAt = new Date();
      await this.repo.save(asset);
      this.logger.warn(`Asset ${asset.id} AV scan ERROR`);
    }
  }

  private async markClean(asset: MediaAssetOrmEntity): Promise<void> {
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
    asset.avStatus = AvStatus.INFECTED;
    asset.avScannedAt = new Date();
    asset.avSignature = signature;
    await this.repo.save(asset);
    this.logger.warn(`Asset ${asset.id} AV INFECTED (${signature ?? 'unknown'}) — quarantined`);
    this.notify(asset);
  }

  /** Notifica el estado actual del asset en vivo (WebSocket). No bloquea. */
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
