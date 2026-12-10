import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OcrJobFailureService } from './ocr-job-failure.service';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DOCUMENT_NOTIFIER } from '@domain/ports';
import { DocumentProgressStatus, DocumentStatus } from '@domain/enums';

const makeDoc = (overrides: Partial<IngestionDocumentOrmEntity> = {}) =>
  ({
    id: 'doc-1',
    documentType: 'MATCH_SHEET',
    status: DocumentStatus.PROCESSING,
    errorMessage: undefined,
    ocrRawText: 'raw',
    ...overrides,
  }) as IngestionDocumentOrmEntity;

const makeJob = (attemptsMade: number, attempts = 5) =>
  ({
    id: 'doc-1',
    data: { documentId: 'doc-1' },
    opts: { attempts },
    attemptsMade,
  }) as any;

describe('OcrJobFailureService', () => {
  let service: OcrJobFailureService;
  const docRepo = { findOne: jest.fn(), save: jest.fn() };
  const notifier = { notifyProgress: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    jest.clearAllMocks();
    docRepo.save.mockImplementation(async (doc: any) => doc);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OcrJobFailureService,
        { provide: getRepositoryToken(IngestionDocumentOrmEntity), useValue: docRepo },
        { provide: DOCUMENT_NOTIFIER, useValue: notifier },
      ],
    }).compile();
    service = module.get(OcrJobFailureService);
  });

  it('ignores intermediate failed attempts', async () => {
    const doc = makeDoc();
    docRepo.findOne.mockResolvedValue(doc);

    await service.handle(makeJob(2, 5), new Error('temporary'));

    expect(docRepo.save).not.toHaveBeenCalled();
    expect(notifier.notifyProgress).not.toHaveBeenCalled();
  });

  it('marks the document FAILED and notifies on the final attempt', async () => {
    const doc = makeDoc();
    docRepo.findOne.mockResolvedValue(doc);

    await service.handle(makeJob(5, 5), new Error('MinerU unavailable'));

    expect(doc.status).toBe(DocumentStatus.FAILED);
    expect(doc.errorMessage).toBe('MinerU unavailable');
    expect(docRepo.save).toHaveBeenCalledWith(doc);
    expect(notifier.notifyProgress).toHaveBeenCalledWith(
      expect.objectContaining({
        documentId: 'doc-1',
        status: DocumentProgressStatus.FAILED,
        error: 'MinerU unavailable',
      }),
    );
  });

  it('does not overwrite a document that reached REVIEW concurrently', async () => {
    const doc = makeDoc({ status: DocumentStatus.REVIEW });
    docRepo.findOne.mockResolvedValue(doc);

    await service.handle(makeJob(5, 5), new Error('late failure'));

    expect(docRepo.save).not.toHaveBeenCalled();
    expect(notifier.notifyProgress).not.toHaveBeenCalled();
  });

  it('ignores jobs without document data', async () => {
    await service.handle(undefined, new Error('x'));
    await service.handle(
      { id: 'x', data: {}, opts: { attempts: 1 }, attemptsMade: 1 } as any,
      new Error('x'),
    );
    expect(docRepo.findOne).not.toHaveBeenCalled();
  });
});
