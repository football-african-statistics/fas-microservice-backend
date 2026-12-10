import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { EventBusService, EVENTS, IngestionApprovedPayload } from '@fas/shared';
import { ReviewDocumentCommand } from '../review-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus, DocumentType } from '@domain/enums';

@CommandHandler(ReviewDocumentCommand)
export class ReviewDocumentHandler implements ICommandHandler<ReviewDocumentCommand> {
  private readonly logger = new Logger(ReviewDocumentHandler.name);

  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
    private readonly eventBus: EventBusService,
  ) {}

  async execute(command: ReviewDocumentCommand) {
    const { input, reviewedBy } = command;

    const { documentId, decision, notes, correctedData, resolvedReferences } = input;

    const doc = await this.repo.findOne({ where: { id: documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.status !== DocumentStatus.REVIEW)
      throw new BadRequestException('Document is not in REVIEW status');

    if (decision === 'APPROVED') {
      this.assertApprovable(
        doc.documentType,
        correctedData ?? doc.extractedData,
        resolvedReferences,
      );
    }

    doc.status = decision === 'APPROVED' ? DocumentStatus.APPROVED : DocumentStatus.REJECTED;
    doc.reviewedBy = reviewedBy;
    doc.reviewedAt = new Date();
    doc.reviewNotes = notes || undefined;

    // If admin corrected the data, update it
    if (correctedData) {
      doc.extractedData = correctedData;
    }

    // Best-effort label from the extracted data, so the list can show which
    // entity this document produced before the downstream event arrives.
    if (decision === 'APPROVED') {
      doc.targetEntityLabel = this.entityLabel(doc.documentType, doc.extractedData);
    }

    await this.repo.save(doc);

    // If APPROVED, resolve references and publish event so the target service
    // creates the real entity in its own DB. teams-service handles
    // PLAYER_CV/SQUAD_LIST/COACH_PROFILE/REFEREE_PROFILE; competitions-service
    // handles MATCH_SHEET. Each service filters by documentType.
    if (decision === 'APPROVED' && this.hasEntityListener(doc.documentType)) {
      await this.emitApproved(doc, reviewedBy, resolvedReferences);
    }

    return doc;
  }

  /**
   * Rejects approvals that would produce an invalid downstream entity. An
   * ACADEMY needs an ISO alpha-2 country, either extracted or supplied by the
   * federation resolved during review (never inferred from the academy name).
   */
  private assertApprovable(
    type: DocumentType,
    data: Record<string, any> | undefined,
    references?: Record<string, string>,
  ) {
    if (type !== DocumentType.ACADEMY) return;
    const isIso = (value: unknown) =>
      /^[A-Z]{2}$/.test(
        String(value ?? '')
          .trim()
          .toUpperCase(),
      );
    if (!isIso(data?.countryCode) && !isIso(references?.federationCountryCode)) {
      throw new BadRequestException(
        'ACADEMY approval requires countryCode or a federation with an ISO country',
      );
    }
  }

  private entityLabel(
    type: DocumentType,
    data: Record<string, any> | undefined,
  ): string | undefined {
    if (!data) return undefined;
    const first = (key: string) => (Array.isArray(data[key]) ? data[key][0] : data[key]);
    switch (type) {
      case DocumentType.PLAYER_CV:
      case DocumentType.COACH_PROFILE:
      case DocumentType.REFEREE_PROFILE:
        return [data.firstName, data.lastName].filter(Boolean).join(' ').trim() || undefined;
      case DocumentType.MATCH_SHEET: {
        const m = first('matches') ?? data;
        return m?.homeTeam && m?.awayTeam ? `${m.homeTeam} vs ${m.awayTeam}` : undefined;
      }
      case DocumentType.SQUAD_LIST:
        return data.teamName ?? first('teams')?.teamName ?? undefined;
      case DocumentType.REFEREE_LIST:
        return `List (${Array.isArray(data.referees) ? data.referees.length : 0} referees)`;
      case DocumentType.REFEREE_EVALUATION:
        return data.competition ?? undefined;
      case DocumentType.ACADEMY:
        return data.name ?? undefined;
      default:
        return undefined;
    }
  }

  /** Document types that have a downstream listener creating the real entity. */
  private hasEntityListener(documentType: DocumentType): boolean {
    return [
      DocumentType.PLAYER_CV,
      DocumentType.COACH_PROFILE,
      DocumentType.REFEREE_PROFILE,
      DocumentType.SQUAD_LIST,
      DocumentType.MATCH_SHEET,
      DocumentType.REFEREE_APPOINTMENT,
      DocumentType.REFEREE_LIST,
      DocumentType.REFEREE_EVALUATION,
      DocumentType.ACADEMY,
    ].includes(documentType);
  }

  private async emitApproved(
    doc: IngestionDocumentOrmEntity,
    reviewedBy: string,
    resolvedReferences?: Record<string, string>,
  ) {
    const payload: IngestionApprovedPayload = {
      documentId: doc.id,
      documentType: doc.documentType,
      extractedData: doc.extractedData || {},
      resolvedReferences: resolvedReferences || {},
      reviewedBy,
    };

    await this.eventBus.publish(EVENTS.INGESTION_APPROVED, payload, 'data-ingestion-service');
    this.logger.log(
      `Published ${EVENTS.INGESTION_APPROVED} for document ${doc.id} (${doc.documentType})`,
    );
  }
}
