import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job } from 'bullmq';
import { DocumentNotifier, DOCUMENT_NOTIFIER } from '@domain/ports';
import { Inject } from '@nestjs/common';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentProgressStatus, DocumentStatus } from '@domain/enums';
import type { OcrJobData } from './ocr-extraction.worker';
import { formatError } from '@infrastructure/adapters/error-utils';

/**
 * Marks an OCR job as terminally failed once BullMQ has exhausted all retries.
 *
 * Transient failures are deliberately ignored here: BullMQ owns the retry
 * schedule and the UI already receives normal progress events. Only the final
 * attempt transitions the document to FAILED, so operators and users can tell
 * a technical failure apart from poor document quality.
 */
@Injectable()
export class OcrJobFailureService {
  private readonly logger = new Logger(OcrJobFailureService.name);

  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly docRepo: Repository<IngestionDocumentOrmEntity>,
    @Inject(DOCUMENT_NOTIFIER)
    private readonly notifier: DocumentNotifier,
  ) {}

  async handle(job: Job<OcrJobData> | undefined, error: Error): Promise<void> {
    if (!job?.id || !job.data?.documentId) return;
    const maxAttempts = job.opts?.attempts ?? 1;
    if (job.attemptsMade < maxAttempts) return;

    const doc = await this.docRepo.findOne({ where: { id: job.data.documentId } });
    if (!doc) return;
    // A concurrent finalization may have moved the document to REVIEW.
    if (
      [DocumentStatus.REVIEW, DocumentStatus.APPROVED, DocumentStatus.REJECTED].includes(doc.status)
    ) {
      return;
    }

    const errorMessage = formatError(error);
    doc.status = DocumentStatus.FAILED;
    doc.errorMessage = errorMessage;
    await this.docRepo.save(doc);
    await this.notifier.notifyProgress({
      documentId: doc.id,
      documentType: doc.documentType,
      status: DocumentProgressStatus.FAILED,
      message: 'OCR processing failed after all retries. Requeue the document to try again.',
      error: errorMessage,
      ocrRawText: doc.ocrRawText,
    });
    this.logger.error(
      `Document ${doc.id} marked FAILED after ${job.attemptsMade} attempts: ${errorMessage}`,
    );
  }
}

export function isFinalJobAttempt(job: Job<OcrJobData> | undefined): boolean {
  if (!job) return false;
  return job.attemptsMade >= (job.opts?.attempts ?? 1);
}
