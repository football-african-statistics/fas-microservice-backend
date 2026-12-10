import { Injectable, Logger, Inject } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AvStatus, MediaAssetKind, MediaService, MediaTranscodeStatus } from '@fas/shared';
import { TranscodeService } from './transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus } from '@domain/enums';
import { MEDIA_STATUS_NOTIFIER, MediaStatusNotifier } from '@domain/ports';
import { ProcessDocumentCommand } from '@application/commands/process-document.command';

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
    private readonly mediaService: MediaService,
    private readonly transcodeService: TranscodeService,
    @Inject(MEDIA_STATUS_NOTIFIER)
    private readonly notifier: MediaStatusNotifier,
    private readonly commandBus: CommandBus,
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
    // Temporary OCR inputs are an implementation detail of the old Textract
    // path and are not persisted as media assets. They can already be gone by
    // the time the AV event arrives, so they must not produce warnings.
    if (s3Key.startsWith('textract-input/')) return true;

    const asset = await this.repo.findOne({ where: { s3Key } });
    if (asset) {
      await this.apply(asset, status, signature);
      return true;
    }
    // No es un media asset: puede ser un documento de ingesta (OCR).
    const doc = await this.findDocumentByAnyKey(s3Key);
    if (doc) {
      await this.reconcileDocument(doc);
      return true;
    }
    this.logger.warn(`Evento AV para key ${s3Key} sin asset ni documento asociado; se descarta`);
    return false;
  }

  /**
   * Localiza el documento de ingesta al que pertenece una key S3: por su archivo
   * principal (`s3Key`) o por ser una página adicional (multi-página), que vive
   * dentro de `extractedData.additionalFiles`. Así los eventos de las páginas 2+
   * también reconcilian el documento.
   */
  private async findDocumentByAnyKey(key: string): Promise<IngestionDocumentOrmEntity | null> {
    const main = await this.docRepo.findOne({ where: { s3Key: key } });
    if (main) return main;
    return this.docRepo
      .createQueryBuilder('doc')
      .where(`doc.extracted_data -> 'additionalFiles' @> :arr::jsonb`, {
        arr: JSON.stringify([key]),
      })
      .getOne();
  }

  /**
   * Relee las etiquetas AV de TODOS los archivos del documento y aplica el
   * veredicto combinado. Si todos están limpios y el documento sigue en
   * `UPLOADED`, dispara el procesamiento OCR automáticamente (el usuario ya no
   * tiene que pulsar "Process"). Idempotente y tolerante a etiquetas ausentes:
   * si algún archivo aún no está escaneado, deja el documento en `PENDING` y se
   * reintenta con el siguiente evento (o con el poller de respaldo).
   * - INFECTED (o cuarentena): rechaza el documento.
   * - ERROR: marca el escaneo como erróneo y no procesa.
   * - CLEAN en todos: marca CLEAN y encola el OCR (ProcessDocumentCommand).
   */
  async reconcileDocument(doc: IngestionDocumentOrmEntity): Promise<void> {
    // Ya procesado o en curso: nada que hacer.
    if (doc.status !== DocumentStatus.UPLOADED) return;

    // Bulk imports sin AV: no hay tag que esperar, disparamos el OCR directo.
    if (doc.skipAv) {
      doc.avStatus = AvStatus.CLEAN;
      doc.avScannedAt = new Date();
      await this.docRepo.save(doc);
      this.logger.log(`Documento ${doc.id} (skipAv) → auto-procesando sin AV`);
      try {
        await this.commandBus.execute(new ProcessDocumentCommand(doc.id));
      } catch (err: any) {
        this.logger.warn(`Auto-proceso diferido para ${doc.id}: ${err.message}`);
      }
      return;
    }

    const keys = [doc.s3Key, ...((doc.extractedData?.additionalFiles as string[]) ?? [])];

    for (const key of keys) {
      let status: string | undefined;
      try {
        const tags = await this.mediaService.getObjectTags(key);
        status = tags['av-status'];
      } catch (err: any) {
        // Objeto ausente (movido a cuarentena por la Lambda) → infectado.
        if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) {
          await this.reject(doc, 'El archivo fue puesto en cuarentena por el antivirus.');
          return;
        }
        throw err;
      }

      if (status === 'INFECTED') {
        await this.reject(doc, 'Amenaza detectada por el antivirus.');
        return;
      }
      if (status === 'ERROR') {
        if (doc.avStatus !== AvStatus.ERROR) {
          doc.avStatus = AvStatus.ERROR;
          doc.avScannedAt = new Date();
          await this.docRepo.save(doc);
          this.logger.warn(`Documento ${doc.id} AV scan ERROR`);
        }
        return;
      }
      if (status !== 'CLEAN') {
        // Aún escaneándose: dejar PENDING y esperar al siguiente evento.
        if (doc.avStatus !== AvStatus.PENDING) {
          doc.avStatus = AvStatus.PENDING;
          await this.docRepo.save(doc);
        }
        return;
      }
    }

    // Todos los archivos CLEAN: persistir y arrancar el OCR automáticamente.
    doc.avStatus = AvStatus.CLEAN;
    doc.avScannedAt = new Date();
    await this.docRepo.save(doc);
    this.logger.log(`Documento ${doc.id} AV CLEAN → auto-procesando`);

    try {
      await this.commandBus.execute(new ProcessDocumentCommand(doc.id));
    } catch (err: any) {
      // ProcessDocumentHandler revalida las etiquetas; una carrera aquí es
      // benigna: el siguiente evento o el poller reintentará.
      this.logger.warn(`Auto-proceso diferido para documento ${doc.id}: ${err.message}`);
    }
  }

  /** Marca un documento de ingesta como rechazado por el antivirus. */
  private async reject(
    doc: IngestionDocumentOrmEntity,
    reason: string,
    signature?: string,
  ): Promise<void> {
    if (doc.avStatus === AvStatus.INFECTED && doc.status === DocumentStatus.REJECTED) return;
    doc.status = DocumentStatus.REJECTED;
    doc.errorMessage = reason;
    doc.avStatus = AvStatus.INFECTED;
    doc.avScannedAt = new Date();
    doc.avSignature = signature;
    await this.docRepo.save(doc);
    this.logger.warn(`Documento ${doc.id} rechazado por antivirus: ${reason}`);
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
