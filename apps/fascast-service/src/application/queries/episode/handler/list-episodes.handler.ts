import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { EPISODE_REPOSITORY, EpisodeRepository } from '@domain/ports/episode-repository.interface';
import { ListEpisodesQuery } from '../list-episodes.query';
import { FascastMediaService } from '@application/services/fascast-media.service';

@QueryHandler(ListEpisodesQuery)
export class ListEpisodesHandler implements IQueryHandler<ListEpisodesQuery> {
  constructor(
    @Inject(EPISODE_REPOSITORY)
    private readonly episodes: EpisodeRepository,
    private readonly media: FascastMediaService,
  ) {}

  async execute(query: ListEpisodesQuery) {
    const { items, total } = await this.episodes.search(query.filters);
    return { items: await Promise.all(items.map((ep) => this.media.episode(ep))), total };
  }
}
