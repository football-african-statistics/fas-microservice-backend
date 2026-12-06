import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EPISODE_REPOSITORY, EpisodeRepository } from '@domain/ports/episode-repository.interface';
import { DeleteEpisodeCommand } from '../delete-episode.command';

@CommandHandler(DeleteEpisodeCommand)
export class DeleteEpisodeHandler implements ICommandHandler<DeleteEpisodeCommand> {
  constructor(
    @Inject(EPISODE_REPOSITORY)
    private readonly episodes: EpisodeRepository,
  ) {}

  execute(command: DeleteEpisodeCommand) {
    return this.episodes.delete(command.id);
  }
}
