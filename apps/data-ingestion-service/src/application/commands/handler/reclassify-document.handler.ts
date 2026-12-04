import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { ReclassifyDocumentCommand } from '../reclassify-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus } from '@domain/enums';

/**
 * Changes a document's type from REVIEW and re-runs ONLY the LLM step with the
 * new type's prompt (OCR text is reused). The OCR worker runs with `skipOcr`.
 */
@CommandHandler(ReclassifyDocumentCommand)
export class ReclassifyDocumentHandler implements ICommandHandler<ReclassifyDocumentCommand> {
  private readonly logger = new Logger(ReclassifyDocumentHandler.name);
  private readonly queue: Queue;

  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
    private readonly config: ConfigService,
  ) {
    this.queue = new Queue('ocr-extraction', {
      connection: {
        host: this.config.get('REDIS_HOST', 'localhost'),
        port: this.config.get<number>('REDIS_PORT', 6379),
      },
    });
  }

  async execute(command: ReclassifyDocumentCommand) {
    const doc = await this.repo.findOne({ where: { id: command.documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.status !== DocumentStatus.REVIEW)
      throw new BadRequestException('Only documents in REVIEW can be reclassified');
    if (!doc.ocrRawText)
      throw new BadRequestException('Document has no OCR text to re-extract from');

    doc.documentType = command.documentType;
    doc.extractedData = undefined;
    doc.errorMessage = undefined;
    await this.repo.save(doc);

    await this.queue.add(
      'process',
      { documentId: doc.id, skipOcr: true },
      {
        jobId: `reclassify-${doc.id}-${Date.now()}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
      },
    );

    this.logger.log(`Reclassified document ${doc.id} -> ${command.documentType}, re-extracting`);
    return { documentId: doc.id, documentType: doc.documentType };
  }
}
