import { Test } from '@nestjs/testing';
import { GetPodcastHandler } from './get-podcast.handler';
import { PODCAST_REPOSITORY } from '@domain/ports/podcast-repository.interface';
import { FascastMediaService } from '@application/services/fascast-media.service';
import { GetPodcastQuery } from '../get-podcast.query';

describe('GetPodcastHandler', () => {
  const repo = {
    findById: jest.fn(
      async (): Promise<{ id: string; title: string } | null> => ({
        id: 'p1',
        title: 'FASCAST',
      }),
    ),
  };
  const media = {
    podcast: jest.fn(async (p) => ({ ...p, coverUrl: null })),
  };

  let handler: GetPodcastHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        GetPodcastHandler,
        { provide: PODCAST_REPOSITORY, useValue: repo },
        { provide: FascastMediaService, useValue: media },
      ],
    }).compile();
    handler = module.get(GetPodcastHandler);
  });

  it('pide solo publicado en la lectura pública', async () => {
    await handler.execute(new GetPodcastQuery('p1', true));
    expect(repo.findById).toHaveBeenCalledWith('p1', true);
  });

  it('devuelve null si no existe', async () => {
    repo.findById.mockImplementationOnce(async () => null);
    const result = await handler.execute(new GetPodcastQuery('p-x', true));
    expect(result).toBeNull();
    expect(media.podcast).not.toHaveBeenCalled();
  });
});
