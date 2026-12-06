import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { FascastEpisodeCategory, FascastEpisodeFormat, FascastStatus } from '@domain/enums';
import { EPISODE_REPOSITORY, EpisodeRepository } from '@domain/ports/episode-repository.interface';
import { PODCAST_REPOSITORY, PodcastRepository } from '@domain/ports/podcast-repository.interface';
import { assertPublishable, seasonOf } from '@domain/services';
import { CreateEpisodeCommand } from '../create-episode.command';

@CommandHandler(CreateEpisodeCommand)
export class CreateEpisodeHandler implements ICommandHandler<CreateEpisodeCommand> {
  constructor(
    @Inject(EPISODE_REPOSITORY)
    private readonly episodes: EpisodeRepository,
    @Inject(PODCAST_REPOSITORY)
    private readonly podcasts: PodcastRepository,
  ) {}

  async execute(command: CreateEpisodeCommand) {
    const { input, authorUserId } = command;
    const podcast = await this.podcasts.findById(input.podcastId);
    if (!podcast) throw new NotFoundException('Podcast no encontrado');

    const status = input.status ?? FascastStatus.DRAFT;
    assertPublishable(status, input.audioKey, input.videoKey);

    const recordedOn = input.recordedOn ?? new Date().toISOString().slice(0, 10);
    return this.episodes.save({
      podcastId: input.podcastId,
      number: await this.episodes.nextNumber(input.podcastId),
      title: input.title,
      description: input.description,
      format: input.format ?? FascastEpisodeFormat.NEWS_ROUNDUP,
      category: input.category ?? FascastEpisodeCategory.GENERAL,
      language: input.language ?? podcast.language,
      recordedOn,
      season: seasonOf(recordedOn),
      durationSeconds: input.durationSeconds,
      status,
      audioKey: input.audioKey,
      audioContentType: input.audioContentType,
      videoKey: input.videoKey,
      videoContentType: input.videoContentType,
      coverKey: input.coverKey ?? podcast.coverKey,
      relatedEntityType: input.relatedEntityType,
      relatedEntityId: input.relatedEntityId,
      authorUserId,
      publishedAt: status === FascastStatus.PUBLISHED ? new Date() : undefined,
    });
  }
}
