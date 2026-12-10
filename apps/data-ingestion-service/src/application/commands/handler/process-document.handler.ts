import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaService, AvStatus, redisConnectionOptions } from '@fas/shared';
import { Queue } from 'bullmq';
import { ProcessDocumentCommand } from '../process-document.command';
import { DocumentStatus } from '@domain/enums/document-status.enum';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';

@CommandHandler(ProcessDocumentCommand)
export class ProcessDocumentHandler implements ICommandHandler<ProcessDocumentCommand> {
  private readonly logger = new Logger(ProcessDocumentHandler.name);
  private readonly queue: Queue;

  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
    private readonly config: ConfigService,
    private readonly mediaService: MediaService,
  ) {
    this.queue = new Queue('ocr-extraction', {
      connection: redisConnectionOptions(this.config),
    });
  }

  async execute(command: ProcessDocumentCommand) {
    const doc = await this.repo.findOne({ where: { id: command.documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    // Requeue is allowed only for a technically failed document. A normal
    // upload is accepted from UPLOADED; an active/valid document is not
    // enqueued twice.
    const isRequeue = doc.status === DocumentStatus.FAILED;
    if (!isRequeue && doc.status !== DocumentStatus.UPLOADED) {
      throw new BadRequestException('Document already processed or processing');
    }

    // Gate antivirus (FP-76): no se procesa un documento hasta que su objeto S3
    // esté escaneado y limpio. La Lambda (ClamAV) etiqueta av-status al subir;
    // aquí leemos esa tag en el archivo principal y en los adicionales.
    await this.assertClean(doc);

    // A requeue must not interrupt an active/waiting job. Check before changing
    // the document state so a concurrent worker is never left with an
    // inconsistent UPLOADED status.
    const existingJob = await this.queue.getJob(doc.id);
    if (existingJob) {
      const state = await existingJob.getState();
      if (['active', 'waiting', 'delayed', 'prioritized', 'waiting-children'].includes(state)) {
        throw new BadRequestException('Document is already queued for processing');
      }
      // A previous terminal job must be removed, otherwise BullMQ deduplicates
      // the requeue and the document stays UPLOADED forever.
      if (['failed', 'completed'].includes(state)) {
        await existingJob.remove();
      }
    }

    if (isRequeue) {
      doc.status = DocumentStatus.UPLOADED;
      doc.errorMessage = undefined;
      await this.repo.save(doc);
    }

    // Enqueue job. 5 intentos con backoff exponencial: cubre el caso de carrera
    // en que el veredicto AV pase a CLEAN justo tras encolar (defensa en
    // profundidad del worker reintentando mientras el escaneo termina).
    // jobId = id del documento: deduplica si llegan varios eventos CLEAN (el
    // auto-proceso event-driven + un reintento manual + el poller de respaldo).
    await this.queue.add(
      'process',
      { documentId: doc.id },
      { jobId: doc.id, attempts: 5, backoff: { type: 'exponential', delay: 5000 } },
    );

    return { documentId: doc.id, status: 'QUEUED' };
  }

  /**
   * Verifica el veredicto antivirus de TODOS los objetos del documento (archivo
   * principal + adicionales de multi-página). Lanza si alguno está infectado o
   * si el escaneo aún no ha terminado (el usuario puede reintentar en unos
   * segundos). Si el AV no está desplegado, el objeto nunca tendrá tag; en ese
   * caso se trata como no-limpio para no procesar contenido sin escanear.
   */
  private async assertClean(doc: IngestionDocumentOrmEntity): Promise<void> {
    // Bulk imports from a ClamAV-excluded prefix have no AV verdict to check.
    if (doc.skipAv) {
      doc.avStatus = AvStatus.CLEAN;
      await this.repo.save(doc);
      return;
    }
    const keys = [doc.s3Key, ...((doc.extractedData?.additionalFiles as string[]) ?? [])];

    for (const key of keys) {
      let status: string | undefined;
      try {
        const tags = await this.mediaService.getObjectTags(key);
        status = tags['av-status'];
      } catch (err: any) {
        // Si el objeto no existe (p.ej. movido a cuarentena) → tratar infectado.
        if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) {
          await this.reject(doc, 'El archivo fue puesto en cuarentena por el antivirus.');
          throw new BadRequestException('El documento fue bloqueado por el antivirus.');
        }
        throw err;
      }

      if (status === 'INFECTED') {
        await this.reject(doc, 'Amenaza detectada por el antivirus.');
        throw new BadRequestException('El documento fue bloqueado por el antivirus.');
      }
      if (status !== 'CLEAN') {
        // PENDING / ERROR / sin tag aún: el escaneo no ha confirmado que esté
        // limpio. No se encola; el usuario reintenta en unos segundos.
        if (doc.avStatus !== AvStatus.PENDING) {
          doc.avStatus = AvStatus.PENDING;
          await this.repo.save(doc);
        }
        this.logger.log(`Documento ${doc.id} aún no escaneado (av-status=${status ?? 'none'})`);
        throw new BadRequestException(
          'El documento se está escaneando con el antivirus. Inténtalo de nuevo en unos segundos.',
        );
      }
    }

    // Todos los objetos limpios: persistir el veredicto antes de encolar.
    doc.avStatus = AvStatus.CLEAN;
    doc.avScannedAt = new Date();
    await this.repo.save(doc);
  }

  private async reject(
    doc: IngestionDocumentOrmEntity,
    reason: string,
    signature?: string,
  ): Promise<void> {
    doc.status = DocumentStatus.REJECTED;
    doc.errorMessage = reason;
    doc.avStatus = AvStatus.INFECTED;
    doc.avScannedAt = new Date();
    doc.avSignature = signature;
    await this.repo.save(doc);
    this.logger.warn(`Documento ${doc.id} rechazado por antivirus: ${reason}`);
  }
}
