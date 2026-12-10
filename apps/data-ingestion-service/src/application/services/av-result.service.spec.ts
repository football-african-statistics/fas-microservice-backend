import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CommandBus } from '@nestjs/cqrs';
import { AvStatus, MediaService } from '@fas/shared';

import { AvResultService } from './av-result.service';
import { TranscodeService } from './transcode.service';
import { MediaAssetOrmEntity } from '@infrastructure/persistence/postgres/entities/media-asset.orm-entity';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';
import { DocumentStatus } from '@domain/enums';
import { MEDIA_STATUS_NOTIFIER } from '@domain/ports';
import { ProcessDocumentCommand } from '@application/commands/process-document.command';

/** Documento de ingesta mínimo con los campos que usa el servicio. */
function makeDoc(overrides: Partial<IngestionDocumentOrmEntity> = {}): IngestionDocumentOrmEntity {
  return {
    id: 'doc-1',
    s3Key: 'private/referee-lists/a.pdf',
    status: DocumentStatus.UPLOADED,
    avStatus: AvStatus.PENDING,
    extractedData: undefined,
    ...overrides,
  } as IngestionDocumentOrmEntity;
}

describe('AvResultService', () => {
  let service: AvResultService;

  const assetRepo = { findOne: jest.fn(), save: jest.fn() };
  const queryBuilder = { where: jest.fn().mockReturnThis(), getOne: jest.fn() };
  const docRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const mediaService = { getObjectTags: jest.fn() };
  const transcodeService = { isConfigured: jest.fn().mockReturnValue(false) };
  const notifier = { notifyStatus: jest.fn().mockResolvedValue(undefined) };
  const commandBus = { execute: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    jest.clearAllMocks();
    docRepo.save.mockImplementation(async (d: any) => d);
    assetRepo.save.mockImplementation(async (a: any) => a);
    queryBuilder.getOne.mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AvResultService,
        { provide: getRepositoryToken(MediaAssetOrmEntity), useValue: assetRepo },
        { provide: getRepositoryToken(IngestionDocumentOrmEntity), useValue: docRepo },
        { provide: MediaService, useValue: mediaService },
        { provide: TranscodeService, useValue: transcodeService },
        { provide: MEDIA_STATUS_NOTIFIER, useValue: notifier },
        { provide: CommandBus, useValue: commandBus },
      ],
    }).compile();

    service = module.get(AvResultService);
  });

  describe('reconcileDocument', () => {
    it('archivo único CLEAN → marca CLEAN y auto-procesa', async () => {
      const doc = makeDoc();
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'CLEAN' });

      await service.reconcileDocument(doc);

      expect(doc.avStatus).toBe(AvStatus.CLEAN);
      expect(doc.avScannedAt).toBeInstanceOf(Date);
      expect(docRepo.save).toHaveBeenCalledWith(doc);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(commandBus.execute.mock.calls[0][0]).toBeInstanceOf(ProcessDocumentCommand);
      expect((commandBus.execute.mock.calls[0][0] as ProcessDocumentCommand).documentId).toBe(
        'doc-1',
      );
    });

    it('aún PENDING → no procesa y deja el documento en PENDING', async () => {
      const doc = makeDoc();
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'PENDING' });

      await service.reconcileDocument(doc);

      expect(doc.avStatus).toBe(AvStatus.PENDING);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('sin etiqueta → no procesa', async () => {
      const doc = makeDoc();
      mediaService.getObjectTags.mockResolvedValue({});

      await service.reconcileDocument(doc);

      expect(doc.avStatus).toBe(AvStatus.PENDING);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('INFECTED → rechaza el documento y no procesa', async () => {
      const doc = makeDoc();
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'INFECTED' });

      await service.reconcileDocument(doc);

      expect(doc.status).toBe(DocumentStatus.REJECTED);
      expect(doc.avStatus).toBe(AvStatus.INFECTED);
      expect(doc.errorMessage).toMatch(/antivirus/i);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('ERROR → marca ERROR y no procesa', async () => {
      const doc = makeDoc();
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'ERROR' });

      await service.reconcileDocument(doc);

      expect(doc.avStatus).toBe(AvStatus.ERROR);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('objeto ausente (cuarentena) → rechaza', async () => {
      const doc = makeDoc();
      const err: any = new Error('not found');
      err.name = 'NoSuchKey';
      mediaService.getObjectTags.mockRejectedValue(err);

      await service.reconcileDocument(doc);

      expect(doc.status).toBe(DocumentStatus.REJECTED);
      expect(doc.avStatus).toBe(AvStatus.INFECTED);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('multi-página: todos CLEAN → auto-procesa', async () => {
      const doc = makeDoc({
        extractedData: { additionalFiles: ['private/referee-lists/a-p2.pdf'] },
      });
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'CLEAN' });

      await service.reconcileDocument(doc);

      expect(mediaService.getObjectTags).toHaveBeenCalledTimes(2);
      expect(doc.avStatus).toBe(AvStatus.CLEAN);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('multi-página: una página aún PENDING → no procesa', async () => {
      const doc = makeDoc({
        extractedData: { additionalFiles: ['private/referee-lists/a-p2.pdf'] },
      });
      mediaService.getObjectTags
        .mockResolvedValueOnce({ 'av-status': 'CLEAN' })
        .mockResolvedValueOnce({ 'av-status': 'PENDING' });

      await service.reconcileDocument(doc);

      expect(doc.avStatus).toBe(AvStatus.PENDING);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('ignora documentos ya procesados (status != UPLOADED)', async () => {
      const doc = makeDoc({ status: DocumentStatus.PROCESSING });

      await service.reconcileDocument(doc);

      expect(mediaService.getObjectTags).not.toHaveBeenCalled();
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('no revienta si el auto-proceso falla (carrera con el gate AV)', async () => {
      const doc = makeDoc();
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'CLEAN' });
      commandBus.execute.mockRejectedValueOnce(new Error('aún escaneando'));

      await expect(service.reconcileDocument(doc)).resolves.toBeUndefined();
      expect(doc.avStatus).toBe(AvStatus.CLEAN);
    });
  });

  describe('applyByKey', () => {
    it('aplica a un media asset existente', async () => {
      const asset = { id: 'asset-1', avStatus: AvStatus.PENDING, s3Key: 'media/x.mp4' } as any;
      assetRepo.findOne.mockResolvedValue(asset);

      const found = await service.applyByKey('media/x.mp4', 'CLEAN');

      expect(found).toBe(true);
      expect(asset.avStatus).toBe(AvStatus.CLEAN);
      expect(docRepo.findOne).not.toHaveBeenCalled();
    });

    it('reconcilia un documento por su archivo principal', async () => {
      const doc = makeDoc();
      assetRepo.findOne.mockResolvedValue(null);
      docRepo.findOne.mockResolvedValue(doc);
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'CLEAN' });

      const found = await service.applyByKey('private/referee-lists/a.pdf', 'CLEAN');

      expect(found).toBe(true);
      expect(doc.avStatus).toBe(AvStatus.CLEAN);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('reconcilia un documento por una página adicional (queryBuilder)', async () => {
      const doc = makeDoc({
        extractedData: { additionalFiles: ['private/referee-lists/a-p2.pdf'] },
      });
      assetRepo.findOne.mockResolvedValue(null);
      docRepo.findOne.mockResolvedValue(null);
      queryBuilder.getOne.mockResolvedValue(doc);
      mediaService.getObjectTags.mockResolvedValue({ 'av-status': 'CLEAN' });

      const found = await service.applyByKey('private/referee-lists/a-p2.pdf', 'CLEAN');

      expect(found).toBe(true);
      expect(docRepo.createQueryBuilder).toHaveBeenCalled();
      expect(doc.avStatus).toBe(AvStatus.CLEAN);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('devuelve false si la key no corresponde a nada conocido', async () => {
      assetRepo.findOne.mockResolvedValue(null);
      docRepo.findOne.mockResolvedValue(null);
      queryBuilder.getOne.mockResolvedValue(null);

      const found = await service.applyByKey('private/unknown/file.pdf', 'CLEAN');

      expect(found).toBe(false);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('ignora temporales de Textract sin buscar en la BD', async () => {
      const found = await service.applyByKey('textract-input/textract-123/document.jpg', 'ERROR');

      expect(found).toBe(true);
      expect(assetRepo.findOne).not.toHaveBeenCalled();
      expect(docRepo.findOne).not.toHaveBeenCalled();
      expect(commandBus.execute).not.toHaveBeenCalled();
    });
  });
});
