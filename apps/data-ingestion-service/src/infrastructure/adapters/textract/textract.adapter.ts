import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  TextractClient,
  StartDocumentTextDetectionCommand,
  GetDocumentTextDetectionCommand,
} from '@aws-sdk/client-textract';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import { OcrProvider, OcrResult } from '@domain/ports/ocr-provider.interface';

/**
 * OCR gestionado con Amazon Textract (Detect Document Text, asincrono).
 * El buffer se sube a una clave temporal de S3 y se borra al terminar.
 * No devuelve imagenes extraidas: el worker sigue usando MinerU para los CV.
 */
@Injectable()
export class TextractOcrAdapter implements OcrProvider {
  private readonly logger = new Logger(TextractOcrAdapter.name);
  private readonly textract: TextractClient;
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly jobs = new Map<string, { jobId: string; key: string }>();

  constructor(private readonly config: ConfigService) {
    const region = this.config.get('AWS_REGION', 'eu-west-3');
    const accessKeyId =
      this.config.get<string>('BEDROCK_ACCESS_KEY_ID') ||
      this.config.get<string>('AWS_S3_ACCESS_KEY_ID');
    const secretAccessKey =
      this.config.get<string>('BEDROCK_SECRET_ACCESS_KEY') ||
      this.config.get<string>('AWS_S3_SECRET_ACCESS_KEY');
    const credentials =
      accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined;

    this.textract = new TextractClient({
      region,
      ...(credentials ? { credentials } : {}),
    });
    this.s3 = new S3Client({ region, ...(credentials ? { credentials } : {}) });
    this.bucket = this.config.get('S3_BUCKET', 'fas-platform-media');
    this.logger.log(`Textract OCR listo (region ${region}, bucket ${this.bucket})`);
  }

  async submitTask(fileBuffer: Buffer, filename: string, contentType: string): Promise<string> {
    const taskId = `textract-${randomUUID()}`;
    const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `textract-input/${taskId}/${safe}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: fileBuffer,
        ContentType: contentType,
      }),
    );

    const response = await this.textract.send(
      new StartDocumentTextDetectionCommand({
        DocumentLocation: { S3Object: { Bucket: this.bucket, Name: key } },
      }),
    );
    if (!response.JobId) {
      await this.s3
        .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
        .catch(() => {});
      throw new Error('Textract no devolvio JobId');
    }
    this.jobs.set(taskId, { jobId: response.JobId, key });
    return taskId;
  }

  async getTaskStatus(taskId: string): Promise<OcrResult> {
    const job = this.jobs.get(taskId);
    if (!job) return { taskId, status: 'failed', error: 'unknown Textract task' };
    try {
      const response = await this.textract.send(
        new GetDocumentTextDetectionCommand({ JobId: job.jobId, MaxResults: 1 }),
      );
      const status =
        response.JobStatus === 'SUCCEEDED' || response.JobStatus === 'PARTIAL_SUCCESS'
          ? 'completed'
          : response.JobStatus === 'FAILED'
            ? 'failed'
            : 'processing';
      return {
        taskId,
        status,
        ...(response.StatusMessage ? { error: response.StatusMessage } : {}),
      };
    } catch (err: any) {
      return { taskId, status: 'failed', error: err.message };
    }
  }

  async getTaskResult(taskId: string): Promise<OcrResult> {
    const job = this.jobs.get(taskId);
    if (!job) return { taskId, status: 'failed', error: 'unknown Textract task' };

    const lines: string[] = [];
    let nextToken: string | undefined;
    do {
      const response = await this.textract.send(
        new GetDocumentTextDetectionCommand({ JobId: job.jobId, NextToken: nextToken }),
      );
      for (const block of response.Blocks ?? []) {
        if (block.BlockType === 'LINE' && block.Text) lines.push(block.Text);
      }
      nextToken = response.NextToken;
    } while (nextToken);

    await this.s3
      .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: job.key }))
      .catch(() => {});
    this.jobs.delete(taskId);

    this.logger.log(`Textract ${taskId}: ${lines.length} lineas extraidas`);
    return { taskId, status: 'completed', markdownContent: lines.join('\n') };
  }
}
