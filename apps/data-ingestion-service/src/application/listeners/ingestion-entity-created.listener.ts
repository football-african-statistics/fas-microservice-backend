import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService, EVENTS, IngestionEntityCreatedPayload, DomainEvent } from '@fas/shared';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';

/**
 * Links an approved ingestion document to the entity created downstream by
 * teams-service/competitions-service, so the UI can show which player/match/
 * referee came out of each document.
 */
@Injectable()
export class IngestionEntityCreatedListener implements OnModuleInit {
  private readonly logger = new Logger(IngestionEntityCreatedListener.name);

  constructor(
    private readonly eventBus: EventBusService,
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly docRepo: Repository<IngestionDocumentOrmEntity>,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(EVENTS.INGESTION_ENTITY_CREATED, (event) => this.handle(event));
    this.logger.log(`Listening for ${EVENTS.INGESTION_ENTITY_CREATED}`);
  }

  private async handle(event: DomainEvent) {
    const payload = event.payload as unknown as IngestionEntityCreatedPayload;
    if (!payload?.documentId || !payload?.entityId) return;
    try {
      await this.docRepo.update({ id: payload.documentId }, { targetEntityId: payload.entityId });
      this.logger.log(
        `Linked document ${payload.documentId} -> ${payload.entityType}/${payload.entityId}`,
      );
    } catch (err: any) {
      this.logger.warn(`Could not link document ${payload.documentId}: ${err.message}`);
    }
  }
}
