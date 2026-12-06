import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { EPISODE_REPOSITORY, EpisodeRepository } from '@domain/ports/episode-repository.interface';
import { GetEpisodeByNumberQuery } from '../get-episode-by-number.query';
import { FascastMediaService } from '@application/services/fascast-media.service';

@QueryHandler(GetEpisodeByNumberQuery)
export class GetEpisodeByNumberHandler implements IQueryHandler<GetEpisodeByNumberQuery> {
  constructor(
    @Inject(EPISODE_REPOSITORY)
    private readonly episodes: EpisodeRepository,
    private readonly media: FascastMediaService,
  ) {}

  async execute(query: GetEpisodeByNumberQuery) {
    const episode = await this.episodes.findByNumber(
      query.podcastId,
      query.number,
      query.onlyPublished,
    );
    return this.media.episodeOrNull(episode);
  }
}
