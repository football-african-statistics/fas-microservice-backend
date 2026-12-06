import { Inject, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { FascastStatus } from '@domain/enums';
import { EPISODE_REPOSITORY, EpisodeRepository } from '@domain/ports/episode-repository.interface';
import { assertPublishable, seasonOf } from '@domain/services';
import { UpdateEpisodeCommand } from '../update-episode.command';

@CommandHandler(UpdateEpisodeCommand)
export class UpdateEpisodeHandler implements ICommandHandler<UpdateEpisodeCommand> {
  constructor(
    @Inject(EPISODE_REPOSITORY)
    private readonly episodes: EpisodeRepository,
  ) {}

  async execute(command: UpdateEpisodeCommand) {
    const { input } = command;
    const episode = await this.episodes.findById(input.id);
    if (!episode) throw new NotFoundException('Episodio no encontrado');

    const { id: _id, ...changes } = input;
    Object.assign(episode, changes);
    if (input.recordedOn) episode.season = seasonOf(input.recordedOn);
    if (input.status === FascastStatus.ARCHIVED && !episode.publishedAt) {
      episode.publishedAt = new Date();
    }
    if (input.status === FascastStatus.PUBLISHED) {
      assertPublishable(
        FascastStatus.PUBLISHED,
        changes.audioKey ?? episode.audioKey,
        changes.videoKey ?? episode.videoKey,
      );
      if (!episode.publishedAt) episode.publishedAt = new Date();
    }
    return this.episodes.save(episode);
  }
}
