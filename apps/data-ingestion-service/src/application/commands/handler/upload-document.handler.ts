import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MediaService } from '@fas/shared';
import { UploadDocumentCommand } from '../upload-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';

@CommandHandler(UploadDocumentCommand)
export class UploadDocumentHandler implements ICommandHandler<UploadDocumentCommand> {
  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
    private readonly mediaService: MediaService,
  ) {}

  async execute(command: UploadDocumentCommand) {
    const { documentType, filename, contentType, uploadedBy } = command;

    // 1. Get presigned upload URL
    const folder = documentType === 'PLAYER_CV' ? 'player-cvs' : 'match-sheets';
    const { uploadUrl, key, publicUrl } = await this.mediaService.getUploadUrl(folder, filename, contentType);

    // 2. Create document record
    const doc = this.repo.create({
      documentType,
      s3Key: key,
      originalFilename: filename,
      contentType,
      uploadedBy,
      status: 'UPLOADED',
    });
    await this.repo.save(doc);

    return {
      documentId: doc.id,
      uploadUrl,
      publicUrl,
      status: doc.status,
    };
  }
}
