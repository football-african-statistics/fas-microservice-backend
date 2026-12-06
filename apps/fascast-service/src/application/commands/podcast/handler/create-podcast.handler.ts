import { BadRequestException, Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import slugify from 'slugify';
import { FascastLanguage, FascastStatus } from '@domain/enums';
import { PODCAST_REPOSITORY, PodcastRepository } from '@domain/ports/podcast-repository.interface';
import { CreatePodcastCommand } from '../create-podcast.command';

@CommandHandler(CreatePodcastCommand)
export class CreatePodcastHandler implements ICommandHandler<CreatePodcastCommand> {
  constructor(
    @Inject(PODCAST_REPOSITORY)
    private readonly podcasts: PodcastRepository,
  ) {}

  async execute(command: CreatePodcastCommand) {
    const { input, authorUserId } = command;
    const slug = slugify(input.title, { lower: true, strict: true });
    if (await this.podcasts.findBySlug(slug)) {
      throw new BadRequestException(`Ya existe un pódcast con el slug "${slug}"`);
    }

    const status = input.status ?? FascastStatus.DRAFT;
    return this.podcasts.save({
      title: input.title,
      slug,
      description: input.description,
      language: input.language ?? FascastLanguage.ES,
      coverKey: input.coverKey,
      authorUserId,
      status,
      publishedAt: status === FascastStatus.PUBLISHED ? new Date() : undefined,
    });
  }
}
