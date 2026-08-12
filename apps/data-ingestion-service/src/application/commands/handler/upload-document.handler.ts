import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException } from '@nestjs/common';
import { MediaService } from '@fas/shared';
import { UploadDocumentCommand } from '../upload-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentType, DocumentStatus } from '@domain/enums';

@CommandHandler(UploadDocumentCommand)
export class UploadDocumentHandler implements ICommandHandler<UploadDocumentCommand> {
  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
    private readonly mediaService: MediaService,
  ) {}

  async execute(command: UploadDocumentCommand) {
    const { ingestionUploadInput, userId } = command;

    const { documentType, filename, file } = ingestionUploadInput;

    // 1. Parse Data URI → extract contentType and buffer
    const { contentType, buffer } = this.parseDataUri(file);

    if (buffer.length === 0) {
      throw new BadRequestException('File content is empty');
    }

    // 2. Upload to S3 (private, no public URL)
    const folder = this.getFolder(documentType);
    const { key } = await this.mediaService.upload(folder, filename, buffer, contentType);

    // 3. Create document record
    const doc = this.repo.create({
      documentType: documentType as DocumentType,
      s3Key: key,
      originalFilename: filename,
      contentType,
      uploadedBy: userId,
      status: DocumentStatus.UPLOADED,
    });
    await this.repo.save(doc);

    return {
      documentId: doc.id,
      status: doc.status,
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
      default:
        return 'private/documents';
    }
  }
}
