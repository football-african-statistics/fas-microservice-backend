import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException } from '@nestjs/common';
import { EventBusService, EVENTS } from '@fas/shared';
import { ReviewDocumentHandler } from './review-document.handler';
import { ReviewDocumentCommand } from '../review-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus, DocumentType, ReviewDecision } from '@domain/enums';

describe('ReviewDocumentHandler ACADEMY approval', () => {
  let handler: ReviewDocumentHandler;
  const repo = {
    findOne: jest.fn(),
    save: jest.fn(async (doc) => doc),
  };
  const eventBus = { publish: jest.fn().mockResolvedValue(undefined) };

  const academyDoc = {
    id: 'doc-1',
    status: DocumentStatus.REVIEW,
    documentType: DocumentType.ACADEMY,
    extractedData: { name: 'Future Stars Academy', countryName: 'Ghana' },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.findOne.mockResolvedValue({ ...academyDoc });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewDocumentHandler,
        { provide: getRepositoryToken(IngestionDocumentOrmEntity), useValue: repo },
        { provide: EventBusService, useValue: eventBus },
      ],
    }).compile();
    handler = module.get(ReviewDocumentHandler);
  });

  it('rejects approval without countryCode or federation country', async () => {
    await expect(
      handler.execute(
        new ReviewDocumentCommand(
          {
            documentId: 'doc-1',
            decision: ReviewDecision.APPROVED,
            correctedData: { name: 'Future Stars Academy', countryName: 'Ghana' },
          } as any,
          'reviewer-1',
        ),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repo.save).not.toHaveBeenCalled();
    expect(eventBus.publish).not.toHaveBeenCalled();
  });

  it('accepts approval when federation supplies the country and emits the event', async () => {
    const result = await handler.execute(
      new ReviewDocumentCommand(
        {
          documentId: 'doc-1',
          decision: ReviewDecision.APPROVED,
          correctedData: { name: 'Future Stars Academy', countryName: 'Ghana' },
          resolvedReferences: { federationId: 'fed-1', federationCountryCode: 'GH' },
        } as any,
        'reviewer-1',
      ),
    );

    expect(result.status).toBe(DocumentStatus.APPROVED);
    expect(result.targetEntityLabel).toBe('Future Stars Academy');
    expect(eventBus.publish).toHaveBeenCalledWith(
      EVENTS.INGESTION_APPROVED,
      expect.objectContaining({
        documentId: 'doc-1',
        documentType: DocumentType.ACADEMY,
        resolvedReferences: { federationId: 'fed-1', federationCountryCode: 'GH' },
      }),
      'data-ingestion-service',
    );
  });

  it('accepts a valid OCR country code without federation', async () => {
    repo.findOne.mockResolvedValue({
      ...academyDoc,
      extractedData: { name: 'Académie Locale', countryCode: 'CM' },
    });

    const result = await handler.execute(
      new ReviewDocumentCommand(
        {
          documentId: 'doc-1',
          decision: ReviewDecision.APPROVED,
          correctedData: { name: 'Académie Locale', countryCode: 'CM' },
        } as any,
        'reviewer-1',
      ),
    );

    expect(result.status).toBe(DocumentStatus.APPROVED);
  });
});
