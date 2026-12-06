import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RequestFascastUploadHandler } from './request-fascast-upload.handler';
import { FASCAST_STORAGE } from '@domain/ports/fascast-storage.interface';
import { FascastAssetKind } from '@domain/enums';
import { RequestFascastUploadCommand } from '../request-fascast-upload.command';

describe('RequestFascastUploadHandler', () => {
  const storage = {
    createUploadUrl: jest.fn(async () => ({
      uploadUrl: 'https://s3/put',
      key: 'fascast/audio/e1/123_ep.mp3',
      expiresIn: 900,
    })),
    sign: jest.fn(async () => null),
  };

  let handler: RequestFascastUploadHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [RequestFascastUploadHandler, { provide: FASCAST_STORAGE, useValue: storage }],
    }).compile();
    handler = module.get(RequestFascastUploadHandler);
  });

  it('rechaza MIME no permitido para audio', async () => {
    await expect(
      handler.execute(
        new RequestFascastUploadCommand(
          FascastAssetKind.AUDIO,
          'e1',
          'virus.exe',
          'application/x-msdownload',
        ),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it('crea el ticket para un mp3', async () => {
    const ticket = await handler.execute(
      new RequestFascastUploadCommand(FascastAssetKind.AUDIO, 'e1', 'ep.mp3', 'audio/mpeg'),
    );
    expect(ticket.key).toContain('fascast/audio/e1/');
    expect(ticket.expiresIn).toBe(900);
  });
});
