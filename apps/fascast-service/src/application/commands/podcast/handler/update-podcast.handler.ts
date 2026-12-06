import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import slugify from 'slugify';
import { FascastStatus } from '@domain/enums';
import { PODCAST_REPOSITORY, PodcastRepository } from '@domain/ports/podcast-repository.interface';
import { UpdatePodcastCommand } from '../update-podcast.command';

@CommandHandler(UpdatePodcastCommand)
export class UpdatePodcastHandler implements ICommandHandler<UpdatePodcastCommand> {
  constructor(
    @Inject(PODCAST_REPOSITORY)
    private readonly podcasts: PodcastRepository,
  ) {}

  async execute(command: UpdatePodcastCommand) {
    const { input } = command;
    const podcast = await this.podcasts.findById(input.id);
    if (!podcast) throw new NotFoundException('Podcast no encontrado');

    const { id: _id, ...changes } = input;
    Object.assign(podcast, changes);
    if (input.title) podcast.slug = slugify(input.title, { lower: true, strict: true });
    if (input.status === FascastStatus.PUBLISHED && !podcast.publishedAt) {
      podcast.publishedAt = new Date();
    }
    return this.podcasts.save(podcast);
  }
}
