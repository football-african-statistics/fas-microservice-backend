import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { EPISODE_REPOSITORY, EpisodeRepository } from '@domain/ports/episode-repository.interface';
import { GetEpisodeQuery } from '../get-episode.query';
import { FascastMediaService } from '@application/services/fascast-media.service';

@QueryHandler(GetEpisodeQuery)
export class GetEpisodeHandler implements IQueryHandler<GetEpisodeQuery> {
  constructor(
    @Inject(EPISODE_REPOSITORY)
    private readonly episodes: EpisodeRepository,
    private readonly media: FascastMediaService,
  ) {}

  async execute(query: GetEpisodeQuery) {
    const episode = await this.episodes.findById(query.id, query.onlyPublished);
    return this.media.episodeOrNull(episode);
  }
}
