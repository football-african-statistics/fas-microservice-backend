import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProcessDocumentHandler } from './process-document.handler';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { MediaService } from '@fas/shared';
import { DocumentStatus } from '@domain/enums';
import { ProcessDocumentCommand } from '../process-document.command';

const queueAdd = jest.fn().mockResolvedValue(undefined);
const queueGetJob = jest.fn().mockResolvedValue(undefined);
jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({ add: queueAdd, getJob: queueGetJob })),
}));

describe('ProcessDocumentHandler requeue', () => {
  let handler: ProcessDocumentHandler;
  const docRepo = { findOne: jest.fn(), save: jest.fn() };
  const mediaService = { getObjectTags: jest.fn().mockResolvedValue({ 'av-status': 'CLEAN' }) };

  beforeEach(async () => {
    jest.clearAllMocks();
    docRepo.save.mockImplementation(async (doc: any) => doc);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProcessDocumentHandler,
        { provide: getRepositoryToken(IngestionDocumentOrmEntity), useValue: docRepo },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: MediaService, useValue: mediaService },
      ],
    }).compile();
    handler = module.get(ProcessDocumentHandler);
  });

  it('accepts a technical FAILED document for requeue', async () => {
    const doc = {
      id: 'doc-1',
      status: DocumentStatus.FAILED,
      errorMessage: 'OCR timed out',
      s3Key: 'private/docs/a.pdf',
      skipAv: true,
      extractedData: undefined,
    };
    docRepo.findOne.mockResolvedValue(doc);

    await handler.execute(new ProcessDocumentCommand('doc-1'));

    expect(doc.status).toBe(DocumentStatus.UPLOADED);
    expect(doc.errorMessage).toBeUndefined();
    expect(queueAdd).toHaveBeenCalledWith(
      'process',
      { documentId: 'doc-1' },
      expect.objectContaining({ jobId: 'doc-1', attempts: 5 }),
    );
  });

  it('does not requeue a document already in REVIEW', async () => {
    docRepo.findOne.mockResolvedValue({
      id: 'doc-1',
      status: DocumentStatus.REVIEW,
    });

    await expect(handler.execute(new ProcessDocumentCommand('doc-1'))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(queueAdd).not.toHaveBeenCalled();
  });

  it('refuses to requeue when an active job already exists', async () => {
    docRepo.findOne.mockResolvedValue({
      id: 'doc-1',
      status: DocumentStatus.FAILED,
      errorMessage: 'old',
    });
    queueGetJob.mockResolvedValueOnce({
      getState: jest.fn().mockResolvedValue('active'),
      remove: jest.fn(),
    });

    await expect(handler.execute(new ProcessDocumentCommand('doc-1'))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(queueAdd).not.toHaveBeenCalled();
  });

  it('removes the old failed job before requeueing', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    docRepo.findOne.mockResolvedValue({
      id: 'doc-1',
      status: DocumentStatus.FAILED,
      errorMessage: 'old',
      s3Key: 'private/docs/a.pdf',
      skipAv: true,
      extractedData: undefined,
    });
    queueGetJob.mockResolvedValueOnce({
      getState: jest.fn().mockResolvedValue('failed'),
      remove,
    });

    await handler.execute(new ProcessDocumentCommand('doc-1'));

    expect(remove).toHaveBeenCalled();
    expect(queueAdd).toHaveBeenCalled();
  });

  it('throws NotFound for an unknown document', async () => {
    docRepo.findOne.mockResolvedValue(null);
    await expect(handler.execute(new ProcessDocumentCommand('missing'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
