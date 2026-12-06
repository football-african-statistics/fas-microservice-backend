import { Test } from '@nestjs/testing';
import { ListEpisodesHandler } from './list-episodes.handler';
import { EPISODE_REPOSITORY } from '@domain/ports/episode-repository.interface';
import { FascastMediaService } from '@application/services/fascast-media.service';
import { ListEpisodesQuery } from '../list-episodes.query';

describe('ListEpisodesHandler', () => {
  const repo = {
    search: jest.fn(async () => ({ items: [{ id: 'e1', audioKey: 'a.mp3' }], total: 1 })),
  };
  const media = {
    episode: jest.fn(async (ep) => ({ ...ep, audioUrl: `https://signed/${ep.audioKey}` })),
  };

  let handler: ListEpisodesHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        ListEpisodesHandler,
        { provide: EPISODE_REPOSITORY, useValue: repo },
        { provide: FascastMediaService, useValue: media },
      ],
    }).compile();
    handler = module.get(ListEpisodesHandler);
  });

  it('devuelve items con URL firmada y total', async () => {
    const result = await handler.execute(new ListEpisodesQuery({ onlyPublished: true }));
    expect(repo.search).toHaveBeenCalledWith({ onlyPublished: true });
    expect(result).toEqual({
      items: [{ id: 'e1', audioKey: 'a.mp3', audioUrl: 'https://signed/a.mp3' }],
      total: 1,
    });
  });
});
