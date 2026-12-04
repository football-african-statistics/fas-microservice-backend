import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus } from '@domain/enums';
import { ReopenDocumentCommand } from '../reopen-document.command';

/** Vuelve a poner un documento aprobado/rechazado en REVIEW para corregirlo.
 *  NO publica eventos: la entidad ya creada se actualizara al reaprobar porque
 *  los listeners hacen upsert por sourceDocumentId.
 */
@CommandHandler(ReopenDocumentCommand)
export class ReopenDocumentHandler implements ICommandHandler<ReopenDocumentCommand> {
  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
  ) {}

  async execute(command: ReopenDocumentCommand) {
    const doc = await this.repo.findOne({ where: { id: command.documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (![DocumentStatus.APPROVED, DocumentStatus.REJECTED].includes(doc.status)) {
      throw new BadRequestException('Only approved or rejected documents can be reopened');
    }
    doc.status = DocumentStatus.REVIEW;
    doc.reviewedBy = undefined;
    doc.reviewedAt = undefined;
    await this.repo.save(doc);
    return doc;
  }
}
