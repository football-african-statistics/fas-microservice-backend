import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PODCAST_REPOSITORY, PodcastRepository } from '@domain/ports/podcast-repository.interface';
import { DeletePodcastCommand } from '../delete-podcast.command';

@CommandHandler(DeletePodcastCommand)
export class DeletePodcastHandler implements ICommandHandler<DeletePodcastCommand> {
  constructor(
    @Inject(PODCAST_REPOSITORY)
    private readonly podcasts: PodcastRepository,
  ) {}

  execute(command: DeletePodcastCommand) {
    return this.podcasts.delete(command.id);
  }
}
