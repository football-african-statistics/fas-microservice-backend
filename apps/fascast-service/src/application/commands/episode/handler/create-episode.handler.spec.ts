import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CreateEpisodeHandler } from './create-episode.handler';
import { EPISODE_REPOSITORY } from '@domain/ports/episode-repository.interface';
import { PODCAST_REPOSITORY } from '@domain/ports/podcast-repository.interface';
import { FascastLanguage, FascastStatus } from '@domain/enums';
import { CreateEpisodeCommand } from '../create-episode.command';

describe('CreateEpisodeHandler', () => {
  const episodes = {
    nextNumber: jest.fn(async () => 5),
    save: jest.fn(async (e) => ({ id: 'e1', ...e })),
  };
  const podcasts = {
    findById: jest.fn(
      async (): Promise<{ id: string; language: FascastLanguage } | null> => ({
        id: 'p1',
        language: FascastLanguage.ES,
      }),
    ),
  };

  let handler: CreateEpisodeHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        CreateEpisodeHandler,
        { provide: EPISODE_REPOSITORY, useValue: episodes },
        { provide: PODCAST_REPOSITORY, useValue: podcasts },
      ],
    }).compile();
    handler = module.get(CreateEpisodeHandler);
  });

  it('asigna el siguiente número y la temporada agosto-julio', async () => {
    const ep = await handler.execute(
      new CreateEpisodeCommand({
        podcastId: 'p1',
        title: 'Previa',
        recordedOn: '2025-09-15',
      }),
    );
    expect(ep.number).toBe(5);
    expect(ep.season).toBe('2025-26');
    expect(ep.status).toBe(FascastStatus.DRAFT);
  });

  it('rechaza publicar sin audio ni vídeo', async () => {
    await expect(
      handler.execute(
        new CreateEpisodeCommand({
          podcastId: 'p1',
          title: 'Sin archivo',
          status: FascastStatus.PUBLISHED,
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(episodes.save).not.toHaveBeenCalled();
  });

  it('lanza NotFound si el pódcast no existe', async () => {
    podcasts.findById.mockResolvedValueOnce(null);
    await expect(
      handler.execute(
        new CreateEpisodeCommand({
          podcastId: 'p-x',
          title: 'X',
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
