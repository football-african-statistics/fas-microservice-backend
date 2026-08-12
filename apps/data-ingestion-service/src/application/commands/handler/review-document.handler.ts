import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ReviewDocumentCommand } from '../review-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus } from '@domain/enums';

@CommandHandler(ReviewDocumentCommand)
export class ReviewDocumentHandler implements ICommandHandler<ReviewDocumentCommand> {
  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
  ) {}

  async execute(command: ReviewDocumentCommand) {
    const { documentId, decision, reviewedBy, notes, correctedData } = command;

    const doc = await this.repo.findOne({ where: { id: documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.status !== DocumentStatus.REVIEW)
      throw new BadRequestException('Document is not in REVIEW status');

    doc.status = decision === 'APPROVED' ? DocumentStatus.APPROVED : DocumentStatus.REJECTED;
    doc.reviewedBy = reviewedBy;
    doc.reviewedAt = new Date();
    doc.reviewNotes = notes || undefined;

    // If admin corrected the data, update it
    if (correctedData) {
      doc.extractedData = correctedData;
    }

    await this.repo.save(doc);

    // TODO: If APPROVED, emit event to create entity in target service
    // e.g., EventBus.publish('ingestion.approved', { documentType, extractedData })

    return doc;
  }
}
