import { Injectable, Logger, Inject, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import { OcrProvider, OCR_PROVIDER } from '@domain/ports/ocr-provider.interface';
import { LlmExtractor, LLM_EXTRACTOR } from '@domain/ports/llm-extractor.interface';
import { DocumentNotifier, DOCUMENT_NOTIFIER } from '@domain/ports/document-notifier.interface';
import { MediaService } from '@fas/shared';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentType, DocumentStatus, DocumentProgressStatus } from '@domain/enums';

export interface OcrJobData {
  documentId: string;
}

@Injectable()
export class OcrExtractionWorker implements OnModuleInit {
  private readonly logger = new Logger(OcrExtractionWorker.name);
  private worker!: Worker;

  constructor(
    @Inject(OCR_PROVIDER) private readonly ocrProvider: OcrProvider,
    @Inject(LLM_EXTRACTOR) private readonly llmExtractor: LlmExtractor,
    @Inject(DOCUMENT_NOTIFIER) private readonly notifier: DocumentNotifier,
    private readonly mediaService: MediaService,
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly docRepo: Repository<IngestionDocumentOrmEntity>,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    const redisHost = this.config.get('REDIS_HOST', 'localhost');
    const redisPort = this.config.get<number>('REDIS_PORT', 6379);

    this.worker = new Worker('ocr-extraction', (job) => this.process(job), {
      connection: { host: redisHost, port: redisPort },
      concurrency: 1,
    });

    this.worker.on('failed', (job, err) => {
      this.logger.error(`Job ${job?.id} failed: ${err.message}`);
    });

    this.logger.log('OCR Extraction Worker started');
  }

  private async process(job: Job<OcrJobData>) {
    const { documentId } = job.data;
    const doc = await this.docRepo.findOne({ where: { id: documentId } });
    if (!doc) return;

    try {
      // 1. Update status to PROCESSING, clear previous errors
      //doc.status = DocumentStatus.PROCESSING;
      doc.errorMessage = undefined;
      doc.extractedData = undefined;
      await this.docRepo.save(doc);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.PROCESSING,
        message: 'Iniciando procesamiento: descarga y OCR',
      });

      // 2. Download file from S3
      const fileUrl = await this.mediaService.getReadUrl(doc.s3Key);
      const response = await fetch(fileUrl);
      const fileBuffer = Buffer.from(await response.arrayBuffer());

      // 3. Submit to MinerU
      const taskId = await this.ocrProvider.submitTask(
        fileBuffer,
        doc.originalFilename,
        doc.contentType,
      );
      doc.mineruTaskId = taskId;
      await this.docRepo.save(doc);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.OCR_SUBMITTED,
        message: `OCR en cola (task ${taskId})`,
      });

      // 4. Poll until complete
      let result = await this.ocrProvider.getTaskStatus(taskId);
      let attempts = 0;
      while (result.status !== 'completed' && result.status !== 'failed' && attempts < 60) {
        await this.delay(5000);
        result = await this.ocrProvider.getTaskStatus(taskId);
        attempts++;
      }

      if (result.status === 'failed') {
        throw new Error(`MinerU failed: ${result.error}`);
      }

      // 5. Get OCR result
      const ocrResult = await this.ocrProvider.getTaskResult(taskId);
      doc.ocrRawText = ocrResult.markdownContent || '';
      // doc.status = DocumentStatus.EXTRACTED;
      await this.docRepo.save(doc);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.OCR_COMPLETED,
        message: 'OCR completado',
        ocrRawText: doc.ocrRawText,
      });

      this.logger.log(`OCR completed for document ${documentId}, extracting with LLM...`);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.LLM_PROCESSING,
        message: 'Extrayendo datos con LLM',
      });

      // 6. Extract structured data with LLM
      let extractedData: Record<string, any> = {};
      if (doc.documentType === DocumentType.PLAYER_CV) {
        const extraction = await this.llmExtractor.extractPlayerData(doc.ocrRawText);
        extractedData = extraction.data;
      } else if (doc.documentType === DocumentType.MATCH_SHEET) {
        const extraction = await this.llmExtractor.extractMatchSheetData(doc.ocrRawText);
        extractedData = extraction.data;
      } else if (doc.documentType === DocumentType.SQUAD_LIST) {
        const extraction = await this.llmExtractor.extractSquadListData(doc.ocrRawText);
        extractedData = extraction.data;
      } else if (doc.documentType === DocumentType.TRANSFER_DOC) {
        const extraction = await this.llmExtractor.extractTransferData(doc.ocrRawText);
        extractedData = extraction.data;
      } else if (doc.documentType === DocumentType.COACH_PROFILE) {
        const extraction = await this.llmExtractor.extractCoachData(doc.ocrRawText);
        extractedData = extraction.data;
      } else if (doc.documentType === DocumentType.REFEREE_PROFILE) {
        const extraction = await this.llmExtractor.extractRefereeData(doc.ocrRawText);
        extractedData = extraction.data;
      } else {
        const extraction = await this.llmExtractor.extractPlayerData(doc.ocrRawText);
        extractedData = extraction.data;
      }

      // 7. Save extracted data and move to REVIEW
      doc.extractedData = extractedData;
      //doc.status = DocumentStatus.REVIEW;
      await this.docRepo.save(doc);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.READY_FOR_REVIEW,
        message: 'Documento listo para revisión',
        extractedData,
      });

      this.logger.log(`Document ${documentId} ready for review`);
    } catch (error: any) {
      //doc.status = DocumentStatus.EXTRACTED; // Keep whatever OCR text we got
      doc.errorMessage = error.message;
      await this.docRepo.save(doc);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.FAILED,
        message: 'Procesamiento fallido',
        error: error.message,
        ocrRawText: doc.ocrRawText,
      });

      this.logger.error(`Processing failed for ${documentId}: ${error.message}`);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
