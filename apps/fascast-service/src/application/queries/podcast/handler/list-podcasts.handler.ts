import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { FascastStatus } from '@domain/enums';
import { PODCAST_REPOSITORY, PodcastRepository } from '@domain/ports/podcast-repository.interface';
import { ListPodcastsQuery } from '../list-podcasts.query';
import { FascastMediaService } from '@application/services/fascast-media.service';

@QueryHandler(ListPodcastsQuery)
export class ListPodcastsHandler implements IQueryHandler<ListPodcastsQuery> {
  constructor(
    @Inject(PODCAST_REPOSITORY)
    private readonly podcasts: PodcastRepository,
    private readonly media: FascastMediaService,
  ) {}

  async execute(query: ListPodcastsQuery) {
    const status = query.onlyPublished ? FascastStatus.PUBLISHED : query.status;
    const podcasts = await this.podcasts.findAll(status, query.language);
    return Promise.all(podcasts.map((podcast) => this.media.podcast(podcast)));
  }
}
