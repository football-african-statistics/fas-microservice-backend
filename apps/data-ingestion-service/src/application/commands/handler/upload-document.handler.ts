import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException } from '@nestjs/common';
import { MediaService } from '@fas/shared';
import { UploadDocumentCommand } from '../upload-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentType, DocumentStatus } from '@domain/enums';
import { DocumentQualityService } from '@application/services/document-quality.service';

@CommandHandler(UploadDocumentCommand)
export class UploadDocumentHandler implements ICommandHandler<UploadDocumentCommand> {
  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
    private readonly mediaService: MediaService,
    private readonly qualityService: DocumentQualityService,
  ) {}

  async execute(command: UploadDocumentCommand) {
    const { ingestionUploadInput, userId } = command;
    const { documentType, filename, files } = ingestionUploadInput;

    if (!files || files.length === 0) {
      throw new BadRequestException('At least one file is required');
    }

    // 1. Parse all files and validate quality of the first one (representative)
    const parsed = files.map((f, i) => {
      const result = this.parseDataUri(f);
      if (result.buffer.length === 0) {
        throw new BadRequestException(`File ${i + 1} content is empty`);
      }
      return result;
    });

    // 2. Pre-upload quality validation on the first file
    const quality = await this.qualityService.validatePreUpload(
      parsed[0].buffer,
      parsed[0].contentType,
    );
    if (!quality.valid) {
      throw new BadRequestException({
        message: 'Document quality is too low for processing',
        qualityScore: quality.score,
        issues: quality.issues,
      });
    }

    // 3. Upload all files to S3
    const folder = this.getFolder(documentType);
    const s3Keys: string[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const { buffer, contentType } = parsed[i];
      const fileLabel = files.length > 1 ? `${filename}_page${i + 1}` : filename;
      const { key } = await this.mediaService.upload(folder, fileLabel, buffer, contentType);
      s3Keys.push(key);
    }

    // 4. Create document record (s3Key = first file, additional keys stored in metadata)
    const doc = this.repo.create({
      documentType: documentType as DocumentType,
      s3Key: s3Keys[0],
      originalFilename: filename,
      contentType: parsed[0].contentType,
      uploadedBy: userId,
      status: DocumentStatus.UPLOADED,
      extractedData: s3Keys.length > 1 ? { additionalFiles: s3Keys.slice(1) } : undefined,
    });
    await this.repo.save(doc);

    return {
      documentId: doc.id,
      status: doc.status,
      fileCount: s3Keys.length,
      qualityScore: quality.score,
      qualityIssues: quality.issues.length > 0 ? quality.issues : undefined,
    };
  }

  private parseDataUri(dataUri: string): { contentType: string; buffer: Buffer } {
    const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new BadRequestException(
        'Invalid file format. Expected Data URI: data:<contentType>;base64,<content>',
      );
    }
    return {
      contentType: match[1],
      buffer: Buffer.from(match[2], 'base64'),
    };
  }

  private getFolder(documentType: string): string {
    switch (documentType) {
      case DocumentType.PLAYER_CV:
        return 'private/player-cvs';
      case DocumentType.MATCH_SHEET:
        return 'private/match-sheets';
      case DocumentType.SQUAD_LIST:
        return 'private/squad-lists';
      case DocumentType.TRANSFER_DOC:
        return 'private/transfer-docs';
      case DocumentType.REFEREE_APPOINTMENT:
        return 'private/referee-appointments';
      case DocumentType.REFEREE_LIST:
        return 'private/referee-lists';
      case DocumentType.REFEREE_EVALUATION:
        return 'private/referee-evaluations';
      case DocumentType.ACADEMY:
        return 'private/academies';
      default:
        return 'private/documents';
    }
  }
}
