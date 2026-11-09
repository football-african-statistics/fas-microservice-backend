import { Injectable, Logger, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AvStatus, MediaAssetKind, MediaTranscodeStatus } from '@fas/shared';
import { TranscodeService } from './transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus } from '@domain/enums';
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
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly docRepo: Repository<IngestionDocumentOrmEntity>,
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
      // No es un media asset: puede ser un documento de ingesta (OCR).
      if (await this.applyToDocument(s3Key, status, signature)) return true;
      this.logger.warn(`Evento AV para key ${s3Key} sin asset ni documento asociado; se descarta`);
      return false;
    }
    await this.apply(asset, status, signature);
    return true;
  }

  /**
   * Refleja el veredicto antivirus en el documento de ingesta cuyo archivo
   * principal es `s3Key`, para que la UI deje de mostrar "Scanning" sin que el
   * usuario tenga que reintentar. Es solo informativo: ProcessDocumentHandler
   * vuelve a verificar la etiqueta de S3 antes de encolar el OCR.
   * - INFECTED: se rechaza el documento (igual que al detectarlo al procesar).
   * - CLEAN: solo si el documento es de un único archivo; en multi-página se
   *   deja PENDING porque el resto de archivos se verifica al procesar.
   */
  private async applyToDocument(
    s3Key: string,
    status: 'CLEAN' | 'INFECTED' | 'ERROR',
    signature?: string,
  ): Promise<boolean> {
    const doc = await this.docRepo.findOne({ where: { s3Key } });
    if (!doc) return false;

    if (status === 'INFECTED') {
      if (doc.avStatus === AvStatus.INFECTED) return true;
      doc.avStatus = AvStatus.INFECTED;
      doc.avScannedAt = new Date();
      doc.avSignature = signature;
      doc.status = DocumentStatus.REJECTED;
      doc.errorMessage = 'Amenaza detectada por el antivirus.';
      await this.docRepo.save(doc);
      this.logger.warn(`Documento ${doc.id} rechazado por antivirus (${signature ?? 'unknown'})`);
    } else if (status === 'CLEAN') {
      const multi = ((doc.extractedData?.additionalFiles as string[]) ?? []).length > 0;
      if (!multi && doc.avStatus !== AvStatus.CLEAN) {
        doc.avStatus = AvStatus.CLEAN;
        doc.avScannedAt = new Date();
        await this.docRepo.save(doc);
        this.logger.log(`Documento ${doc.id} AV CLEAN`);
      }
    } else if (doc.avStatus !== AvStatus.ERROR) {
      doc.avStatus = AvStatus.ERROR;
      doc.avScannedAt = new Date();
      await this.docRepo.save(doc);
      this.logger.warn(`Documento ${doc.id} AV scan ERROR`);
    }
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
