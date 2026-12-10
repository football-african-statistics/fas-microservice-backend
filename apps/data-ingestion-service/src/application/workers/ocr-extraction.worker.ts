import { Injectable, Logger, Inject, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import {
  OcrProvider,
  OcrImage,
  OCR_PROVIDER,
  TEXTRACT_OCR_PROVIDER,
} from '@domain/ports/ocr-provider.interface';
import { LlmExtractor, LLM_EXTRACTOR } from '@domain/ports/llm-extractor.interface';
import { DocumentNotifier, DOCUMENT_NOTIFIER } from '@domain/ports/document-notifier.interface';
import { MediaService, AvStatus, redisConnectionOptions } from '@fas/shared';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentType, DocumentStatus, DocumentProgressStatus } from '@domain/enums';
import { DocumentQualityService } from '@application/services/document-quality.service';
import { OcrJobFailureService } from './ocr-job-failure.service';
import { formatError } from '@infrastructure/adapters/error-utils';

export interface OcrJobData {
  documentId: string;
  /** Re-run only the LLM step with the current documentType (no MinerU). */
  skipOcr?: boolean;
  /** Bulk import with no AV verdict: skip the AV gate (doc.skipAv is authoritative). */
  skipAv?: boolean;
  /** Force a specific OCR provider for this job (overrides the global split). */
  ocrProvider?: 'mineru' | 'textract';
}

@Injectable()
export class OcrExtractionWorker implements OnModuleInit {
  private readonly logger = new Logger(OcrExtractionWorker.name);
  private worker!: Worker;

  constructor(
    @Inject(OCR_PROVIDER) private readonly ocrProvider: OcrProvider,
    @Inject(TEXTRACT_OCR_PROVIDER) private readonly textractProvider: OcrProvider,
    @Inject(LLM_EXTRACTOR) private readonly llmExtractor: LlmExtractor,
    @Inject(DOCUMENT_NOTIFIER) private readonly notifier: DocumentNotifier,
    private readonly mediaService: MediaService,
    private readonly qualityService: DocumentQualityService,
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly docRepo: Repository<IngestionDocumentOrmEntity>,
    private readonly config: ConfigService,
    private readonly jobFailure: OcrJobFailureService,
  ) {}

  onModuleInit() {
    const conn = redisConnectionOptions(this.config);

    this.worker = new Worker('ocr-extraction', (job) => this.process(job), {
      connection: conn,
      /* 4 jobs (2 por endpoint MinerU) con backoff en Bedrock. */
      concurrency: Number(this.config.get('OCR_WORKER_CONCURRENCY', 2)),
      /* Un reinicio del servicio no debe fallar los jobs que estaban en curso. */
      stalledInterval: 120_000,
      maxStalledCount: 3,
    });

    this.worker.on('failed', (job, err) => {
      this.logger.error(`Job ${job?.id} failed: ${err.message}`);
      void this.jobFailure.handle(job, err);
    });

    this.logger.log('OCR Extraction Worker started');
  }

  private async checkAntivirus(
    doc: IngestionDocumentOrmEntity,
  ): Promise<'CLEAN' | 'INFECTED' | 'PENDING'> {
    // Bulk imports uploaded to a ClamAV-excluded prefix carry skipAv=true:
    // no AV event/tag exists, so bypass the gate instead of retrying forever.
    if (doc.skipAv) return 'CLEAN';
    const keys = [doc.s3Key, ...((doc.extractedData?.additionalFiles as string[]) ?? [])];
    for (const key of keys) {
      let status: string | undefined;
      try {
        const tags = await this.mediaService.getObjectTags(key);
        status = tags['av-status'];
      } catch (err: any) {
        if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) {
          return 'INFECTED';
        }
        throw err;
      }
      if (status === 'INFECTED') return 'INFECTED';
      if (status !== 'CLEAN') return 'PENDING';
    }
    return 'CLEAN';
  }

  private async process(job: Job<OcrJobData>) {
    const { documentId, skipOcr } = job.data;
    const doc = await this.docRepo.findOne({ where: { id: documentId } });
    if (!doc) return;

    // Re-extraction after the admin changed the document type in REVIEW:
    // the OCR text is already in DB and the AV verdict is unchanged.
    if (skipOcr) {
      if (!doc.ocrRawText) {
        throw new Error(`Cannot re-extract document ${documentId}: no OCR text stored`);
      }
      await this.extractAndFinalize(doc, documentId);
      return;
    }

    const guard = await this.checkAntivirus(doc);
    if (guard === 'INFECTED') {
      doc.status = DocumentStatus.REJECTED;
      doc.errorMessage = 'Bloqueado por el antivirus.';
      doc.avStatus = AvStatus.INFECTED;
      doc.avScannedAt = new Date();
      await this.docRepo.save(doc);
      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.FAILED,
        message: 'El documento fue bloqueado por el antivirus.',
        error: 'INFECTED',
      });
      this.logger.warn(`Document ${documentId} blocked by antivirus`);
      return;
    }
    if (guard !== 'CLEAN') {
      throw new Error(`Antivirus scan pending for document ${documentId}; will retry`);
    }

    try {
      // 1. Update status to PROCESSING, clear previous errors
      doc.status = DocumentStatus.PROCESSING;
      doc.errorMessage = undefined;
      // Conservar las paginas extra y la entidad sugerida: el modal de archivos
      // y la vinculacion de entidad dependen de estos datos tras el OCR.
      const previous = doc.extractedData || {};
      const additionalFiles: string[] = Array.isArray(previous.additionalFiles)
        ? previous.additionalFiles
        : [];
      const detectedEntity = previous.detectedEntity;
      doc.extractedData = {
        ...(additionalFiles.length ? { additionalFiles } : {}),
        ...(detectedEntity ? { detectedEntity } : {}),
      };
      await this.docRepo.save(doc);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.PROCESSING,
        message: 'Starting to process OCR',
      });

      // 2. Download file(s) from S3
      const fileUrl = await this.mediaService.getReadUrl(doc.s3Key);
      const fileBuffer = await this.fetchWithRetry(fileUrl);

      // Check for additional files (multi-page uploads)
      const allBuffers: { buffer: Buffer; filename: string; contentType: string }[] = [
        { buffer: fileBuffer, filename: doc.originalFilename, contentType: doc.contentType },
      ];
      // MinerU detecta el formato por la extension del filename: el sufijo de
      // pagina va ANTES de la extension (None_page2.jpeg, no None.jpeg_page2).
      const original = doc.originalFilename || 'document';
      const dot = original.lastIndexOf('.');
      const base = dot > 0 ? original.slice(0, dot) : original;
      const ext = dot > 0 ? original.slice(dot) : '';
      for (let i = 0; i < additionalFiles.length; i++) {
        const url = await this.mediaService.getReadUrl(additionalFiles[i]);
        const extraBuffer = await this.fetchWithRetry(url);
        allBuffers.push({
          buffer: extraBuffer,
          filename: `${base}_page${i + 2}${ext}`,
          contentType: doc.contentType,
        });
      }

      // 3. Plain-text documents (.txt/.md/.csv, e.g. Signal text messages)
      // need no OCR: use the bytes directly as markdown. Images/PDFs/Office
      // documents go to MinerU, which detects the format from the filename.
      const isPlainText = doc.contentType.startsWith('text/');
      let combinedMarkdown = '';
      let allImages: OcrImage[] = [];
      let mainTaskId = '';
      let useTextract = false;

      if (isPlainText) {
        combinedMarkdown = allBuffers.map((f) => f.buffer.toString('utf-8')).join('\n\n---\n\n');
        this.logger.log(`Document ${documentId} is plain text; skipping MinerU`);
        await this.notifier.notifyProgress({
          documentId,
          documentType: doc.documentType,
          status: DocumentProgressStatus.OCR_COMPLETED,
          message: 'Text document (no OCR needed)',
          ocrRawText: combinedMarkdown,
        });
      } else {
        // Reparto entre Textract y las GPUs segun disponibilidad, sin mirar el
        // tipo. Si solo responde 1 endpoint MinerU, su cuota se reduce a la
        // mitad; si no responde ninguno, todo va a Textract.
        const textractEnabled = this.config.get('OCR_TEXTRACT_ENABLED', 'true') !== 'false';
        const share = Number(this.config.get('OCR_TEXTRACT_SHARE', 0.5));
        let healthyGpus = 2;
        try {
          const probe = (this.ocrProvider as any).availableCount;
          if (typeof probe === 'function') healthyGpus = await probe.call(this.ocrProvider);
        } catch {
          healthyGpus = 0;
        }
        const gpuPerMille = Math.round(share * 1000 * Math.min(1, healthyGpus / 2));
        const hash = [...job.data.documentId].reduce(
          (acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0,
          7,
        );
        // Un job puede forzar MinerU sin cambiar la configuracion global.
        useTextract =
          job.data.ocrProvider !== 'mineru' && textractEnabled && hash % 1000 >= gpuPerMille;

        for (const file of allBuffers) {
          const runOcr = async (provider: OcrProvider) => {
            const taskId = await provider.submitTask(file.buffer, file.filename, file.contentType);
            if (!mainTaskId) mainTaskId = taskId;

            await this.notifier.notifyProgress({
              documentId,
              documentType: doc.documentType,
              status: DocumentProgressStatus.OCR_SUBMITTED,
              message: `OCR in queue (${allBuffers.indexOf(file) + 1}/${allBuffers.length})`,
            });

            let result = await provider.getTaskStatus(taskId);
            let attempts = 0;
            while (result.status !== 'completed' && result.status !== 'failed' && attempts < 90) {
              await this.delay(5000);
              result = await provider.getTaskStatus(taskId);
              attempts++;
            }
            if (result.status === 'failed') {
              throw new Error(`OCR failed on file ${file.filename}: ${result.error}`);
            }
            return provider.getTaskResult(taskId);
          };

          let fileResult;
          try {
            fileResult = await runOcr(useTextract ? this.textractProvider : this.ocrProvider);
          } catch (err: any) {
            if (!useTextract) throw err;
            this.logger.warn(`Textract fallo para ${file.filename}, usando MinerU: ${err.message}`);
            fileResult = await runOcr(this.ocrProvider);
          }
          combinedMarkdown += (fileResult.markdownContent || '') + '\n\n---\n\n';
          if (fileResult.images) {
            allImages = [...allImages, ...fileResult.images];
          }
        }
      }

      // Los CV/perfiles necesitan fotos para el recortador. Si el OCR lo hizo
      // Textract (que no devuelve imagenes), pedir solo las fotos a MinerU en
      // una segunda pasada ligera; el texto ya extraido no se toca.
      if (
        useTextract &&
        allImages.length === 0 &&
        (doc.documentType === DocumentType.PLAYER_CV ||
          doc.documentType === DocumentType.COACH_PROFILE)
      ) {
        allImages = await this.extractPhotosFromMinerU(allBuffers);
      }

      doc.mineruTaskId = mainTaskId;
      doc.ocrRawText = combinedMarkdown.trim();
      await this.docRepo.save(doc);

      // 5c. Save OCR markdown to local file for debugging/manual testing
      const debugDir = this.config.get('OCR_DEBUG_DIR', '');
      if (debugDir) {
        try {
          const fs = await import('fs/promises');
          const path = await import('path');
          await fs.mkdir(debugDir, { recursive: true });
          const filename = `${documentId}_${doc.documentType}_${Date.now()}.md`;
          await fs.writeFile(path.join(debugDir, filename), doc.ocrRawText, 'utf-8');
          this.logger.log(`OCR markdown saved: ${path.join(debugDir, filename)}`);
        } catch (err: any) {
          this.logger.warn(`Failed to save OCR debug file: ${err.message}`);
        }
      }

      // Use combined result for downstream processing
      const ocrResult = { images: allImages };

      // 5b. Upload extracted images to S3 (only for PLAYER_CV and COACH_PROFILE)
      // Store S3 KEYS (not URLs). Presigned URLs are generated on-the-fly when
      // the document is queried, because the bucket is private and signed URLs
      // expire — persisting a static URL would return 403.
      const imageKeys: string[] = [];
      const shouldExtractImages =
        doc.documentType === DocumentType.PLAYER_CV ||
        doc.documentType === DocumentType.COACH_PROFILE;
      if (shouldExtractImages && ocrResult.images && ocrResult.images.length > 0) {
        // Keep only photos of people (portraits/players), drop logos/trophies/
        // crowds/fields, and cap the count so the review panel stays usable.
        const maxImages = this.config.get<number>('MAX_PERSON_IMAGES', 5);
        const personImages = ocrResult.images
          .filter((img) => this.isPersonImage(img.description))
          .slice(0, maxImages);

        this.logger.log(
          `Filtered images: ${personImages.length} person photo(s) kept out of ${ocrResult.images.length} total`,
        );

        for (const image of personImages) {
          try {
            const imageBuffer = this.decodeImage(image.data);
            const folder = `ingestion/${documentId}/images`;
            const { key } = await this.mediaService.upload(
              folder,
              image.name,
              imageBuffer,
              image.contentType,
            );
            imageKeys.push(key);
            this.logger.log(`Uploaded image: ${key} (${imageBuffer.length} bytes)`);
          } catch (err: any) {
            this.logger.warn(`Failed to upload image ${image.name}: ${err.message}`);
          }
        }
      }

      // Guardar las claves de fotos YA, antes del LLM: si la extraccion falla,
      // las imagenes no se pierden y se pueden reutilizar al reintentar.
      if (imageKeys.length > 0) {
        doc.extractedData = { ...(doc.extractedData || {}), imageKeys };
        await this.docRepo.save(doc);
      }

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.OCR_COMPLETED,
        message: 'OCR completed',
        ocrRawText: doc.ocrRawText,
      });

      // 5c. Post-OCR quality check
      const ocrQuality = this.qualityService.validatePostOcr(doc.ocrRawText);
      if (!ocrQuality.valid) {
        doc.status = DocumentStatus.POOR_QUALITY;
        doc.errorMessage = ocrQuality.issues.join('; ');
        await this.docRepo.save(doc);

        await this.notifier.notifyProgress({
          documentId,
          documentType: doc.documentType,
          status: DocumentProgressStatus.FAILED,
          message: `Poor document quality (score: ${ocrQuality.score}/100)`,
          error: ocrQuality.issues.join('; '),
          ocrRawText: doc.ocrRawText,
        });

        this.logger.warn(`Document ${documentId} rejected: poor OCR quality (${ocrQuality.score})`);
        return;
      }

      this.logger.log(`OCR completed for document ${documentId}, extracting with LLM...`);

      await this.extractAndFinalize(doc, documentId, imageKeys);
    } catch (error: any) {
      // Do not turn a technical failure into a terminal status on every
      // failed attempt: BullMQ still owns retries (5 attempts). Persist the
      // error for observability and only let the final attempt mark FAILED
      // through OcrJobFailureService, so the document can be requeued.
      const errorMessage = formatError(error);
      doc.errorMessage = errorMessage;
      await this.docRepo.save(doc);

      await this.notifier.notifyProgress({
        documentId,
        documentType: doc.documentType,
        status: DocumentProgressStatus.PROCESSING,
        message: 'Processing attempt failed; retry policy is active',
        error: errorMessage,
        ocrRawText: doc.ocrRawText,
      });

      this.logger.error(`Processing attempt failed for ${documentId}: ${errorMessage}`);
      throw error;
    }
  }

  /**
   * Runs the LLM extraction for the document's CURRENT type and moves it to
   * REVIEW. Shared by the normal OCR flow and by re-extraction after the admin
   * changes the type in the review panel (`skipOcr` job).
   */
  private async extractAndFinalize(
    doc: IngestionDocumentOrmEntity,
    documentId: string,
    imageKeys: string[] = [],
  ): Promise<void> {
    await this.notifier.notifyProgress({
      documentId,
      documentType: doc.documentType,
      status: DocumentProgressStatus.LLM_PROCESSING,
      message: 'Retrieving information',
    });

    doc.status = DocumentStatus.LLM_PROCESSING;
    await this.docRepo.save(doc);

    const text = doc.ocrRawText ?? '';
    let extractedData: Record<string, any> = {};
    switch (doc.documentType) {
      case DocumentType.PLAYER_CV:
        extractedData = (await this.llmExtractor.extractPlayerData(text)).data;
        break;
      case DocumentType.MATCH_SHEET:
        extractedData = (await this.llmExtractor.extractMatchSheetData(text)).data;
        break;
      case DocumentType.SQUAD_LIST:
        extractedData = (await this.llmExtractor.extractSquadListData(text)).data;
        break;
      case DocumentType.TRANSFER_DOC:
        extractedData = (await this.llmExtractor.extractTransferData(text)).data;
        break;
      case DocumentType.COACH_PROFILE:
        extractedData = (await this.llmExtractor.extractCoachData(text)).data;
        break;
      case DocumentType.REFEREE_PROFILE:
        extractedData = (await this.llmExtractor.extractRefereeData(text)).data;
        break;
      case DocumentType.REFEREE_APPOINTMENT:
        extractedData = (await this.llmExtractor.extractRefereeAppointmentsData(text)).data;
        break;
      case DocumentType.REFEREE_LIST:
        extractedData = (await this.llmExtractor.extractRefereeListData(text)).data;
        break;
      case DocumentType.REFEREE_EVALUATION:
        extractedData = (await this.llmExtractor.extractRefereeEvaluationData(text)).data;
        break;
      case DocumentType.UNCLASSIFIED:
        extractedData = (await this.llmExtractor.extractUnclassifiedData(text)).data;
        // If the LLM guessed a concrete type, adopt it so the review shows the right form.
        if (
          extractedData?.documentTypeGuess &&
          Object.values(DocumentType).includes(extractedData.documentTypeGuess)
        ) {
          doc.documentType = extractedData.documentTypeGuess;
        }
        break;
      default:
        extractedData = (await this.llmExtractor.extractUnclassifiedData(text)).data;
    }

    if (Array.isArray(extractedData) && extractedData.length === 1) {
      extractedData = extractedData[0];
    }
    // El adaptador LLM devuelve {} cuando la llamada falla: no debe pasar a
    // REVIEW como si estuviera bien extraido.
    if (!extractedData || Object.keys(extractedData).length === 0) {
      throw new Error('Extraccion LLM vacia; se reprocesara el documento');
    }
    if (imageKeys.length > 0) {
      if (Array.isArray(extractedData)) {
        extractedData = { items: extractedData, imageKeys };
      } else {
        extractedData.imageKeys = imageKeys;
      }
    }
    // El LLM devuelve sus propios datos: conservar ademas las paginas y la
    // entidad que vinieron de la pre-clasificacion del cargador.
    const pre = doc.extractedData as Record<string, any> | null;
    const preserved: Record<string, any> = {};
    if (pre && Array.isArray(pre.additionalFiles) && pre.additionalFiles.length) {
      preserved.additionalFiles = pre.additionalFiles;
    }
    if (pre?.detectedEntity) preserved.detectedEntity = pre.detectedEntity;
    if (pre && Array.isArray(pre.imageKeys) && pre.imageKeys.length) {
      preserved.imageKeys = pre.imageKeys;
    }
    const finalData = Array.isArray(extractedData) ? { items: extractedData } : extractedData;
    doc.extractedData = { ...preserved, ...finalData };
    doc.status = DocumentStatus.REVIEW;
    await this.docRepo.save(doc);

    const notifyData: Record<string, any> = { ...extractedData };
    if (imageKeys.length > 0) {
      const signed = await Promise.all(
        imageKeys.map((key) => this.mediaService.getReadUrl(key, 3600).catch(() => null)),
      );
      notifyData.imageUrls = signed.filter(Boolean);
    }

    await this.notifier.notifyProgress({
      documentId,
      documentType: doc.documentType,
      status: DocumentProgressStatus.READY_FOR_REVIEW,
      message: 'Document ready to review',
      extractedData: notifyData,
    });

    this.logger.log(`Document ${documentId} ready for review (type ${doc.documentType})`);
  }

  /**
   * Segunda pasada sobre los archivos originales para obtener solo las fotos
   * que Textract no devuelve. El texto de MinerU se ignora.
   */
  private async extractPhotosFromMinerU(
    files: { buffer: Buffer; filename: string; contentType: string }[],
  ): Promise<OcrImage[]> {
    const images: OcrImage[] = [];
    for (const file of files) {
      try {
        const taskId = await this.ocrProvider.submitTask(
          file.buffer,
          file.filename,
          file.contentType,
        );
        let result = await this.ocrProvider.getTaskStatus(taskId);
        let attempts = 0;
        while (result.status !== 'completed' && result.status !== 'failed' && attempts < 60) {
          await this.delay(5000);
          result = await this.ocrProvider.getTaskStatus(taskId);
          attempts++;
        }
        if (result.status === 'completed') {
          const final = await this.ocrProvider.getTaskResult(taskId);
          if (final.images) images.push(...final.images);
        } else {
          this.logger.warn(`MinerU foto no completada para ${file.filename}: ${result.error}`);
        }
      } catch (err: any) {
        this.logger.warn(`No se pudieron extraer fotos de ${file.filename}: ${err.message}`);
      }
    }
    return images;
  }

  /** Descarga de S3 con reintentos: fetch falla a veces con 16 jobs en paralelo. */
  private async fetchWithRetry(url: string): Promise<Buffer> {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return Buffer.from(await response.arrayBuffer());
      } catch (err: any) {
        if (attempt >= 4) throw err;
        this.logger.warn(
          ` fetch S3 reintentado (${attempt + 1}/5): ${String(err?.message ?? err).slice(0, 70)}`,
        );
        await this.delay(1000 * 2 ** attempt + Math.random() * 500);
      }
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Decide whether an image is a photo of a person (portrait/player) based on
   * the VLM description. Keeps photos of people, drops logos, trophies, crowds,
   * empty fields, badges. If there is no description, keep it (fail-open).
   */
  /**
   * Decode a MinerU image payload into valid image bytes.
   * MinerU returns base64, but sometimes prefixed with a data URI header and/or
   * padded with whitespace/newlines that corrupt a naive Buffer.from(...,'base64').
   * We strip the data-URI prefix and all non-base64 chars before decoding, then
   * trim any leading garbage before the JPEG/PNG magic bytes as a safety net.
   */
  private decodeImage(raw: string): Buffer {
    // Remove a possible "data:image/...;base64," prefix.
    let b64 = raw.replace(/^data:[^;]+;base64,/, '');
    // Keep only valid base64 characters (drops newlines/spaces/garbage).
    b64 = b64.replace(/[^A-Za-z0-9+/=]/g, '');

    let buf = Buffer.from(b64, 'base64');

    // Safety net: if there is leading garbage before the JPEG (FFD8FF) or
    // PNG (89504E47) signature, cut to the real start of the image.
    const jpegStart = buf.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
    const pngStart = buf.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const start = [jpegStart, pngStart].filter((i) => i > 0).sort((a, b) => a - b)[0];
    if (start !== undefined && start > 0) {
      this.logger.warn(`Trimmed ${start} leading bytes of garbage before image data`);
      buf = buf.subarray(start);
    }

    return buf;
  }

  private isPersonImage(description?: string): boolean {
    if (!description) return true; // no description → keep (fail-open)

    // MinerU adds a boilerplate "(no visible text or symbols)" and often
    // mentions incidental "logo" on jerseys — strip so they don't mislead.
    const cleaned = description
      .toLowerCase()
      .replace(/\(no\s+(?:visible|readable)\s+text[^)]*\)/g, '');

    // Positives take priority: if a person is clearly present, keep the image
    // even if a logo/badge appears on their jersey in the background.
    const positives = [
      'man',
      'woman',
      'player',
      'portrait',
      'person',
      'people',
      'footballer',
      'goalkeeper',
      'coach',
      'dribbl',
      'competing for the ball',
    ];
    if (positives.some((p) => cleaned.includes(p))) return true;

    // No person detected → drop only if it's clearly a non-person subject.
    const negatives = [
      'logo',
      'badge',
      'crest',
      'emblem',
      'trophy',
      'medal',
      'crowd',
      'spectator',
      'signage',
      'banner',
      'scoreboard',
    ];
    if (negatives.some((n) => cleaned.includes(n))) return false;

    // Ambiguous, no clear person and no clear negative → keep (fail-open).
    return true;
  }
}
