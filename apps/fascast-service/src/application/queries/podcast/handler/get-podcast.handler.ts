import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PODCAST_REPOSITORY, PodcastRepository } from '@domain/ports/podcast-repository.interface';
import { GetPodcastQuery } from '../get-podcast.query';
import { FascastMediaService } from '@application/services/fascast-media.service';

@QueryHandler(GetPodcastQuery)
export class GetPodcastHandler implements IQueryHandler<GetPodcastQuery> {
  constructor(
    @Inject(PODCAST_REPOSITORY)
    private readonly podcasts: PodcastRepository,
    private readonly media: FascastMediaService,
  ) {}

  async execute(query: GetPodcastQuery) {
    const podcast = await this.podcasts.findById(query.id, query.onlyPublished);
    return podcast ? this.media.podcast(podcast) : null;
  }
}
