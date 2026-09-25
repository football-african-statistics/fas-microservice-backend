import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { SetLineupMinutesCommand } from '../set-lineup-minutes.command';

const DEFAULT_MATCH_DURATION = 90;

/**
 * Registers the minutes a player was on the pitch in a match and stores the
 * computed total on the lineup row.
 *
 * minutesPlayed = (minuteOff ?? matchDuration) - (minuteOn ?? 0), floored at 0.
 * A starter who played the whole match is minuteOn=0, minuteOff=null → duration.
 * A substitute who came on at 70' is minuteOn=70, minuteOff=null → duration-70.
 */
@CommandHandler(SetLineupMinutesCommand)
export class SetLineupMinutesHandler implements ICommandHandler<SetLineupMinutesCommand> {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly repo: Repository<MatchLineupOrmEntity>,
  ) {}

  async execute(command: SetLineupMinutesCommand) {
    const { input } = command;

    const lineup = await this.resolveLineup(input);

    const duration = input.matchDurationMinutes ?? DEFAULT_MATCH_DURATION;
    const minuteOn = input.minuteOn ?? lineup.minuteOn ?? 0;
    const minuteOff = input.minuteOff ?? lineup.minuteOff ?? null;

    if (minuteOff != null && minuteOff < minuteOn) {
      throw new BadRequestException('minuteOff cannot be earlier than minuteOn');
    }

    const end = minuteOff ?? duration;
    const minutesPlayed = Math.max(0, end - minuteOn);

    lineup.minuteOn = minuteOn;
    lineup.minuteOff = minuteOff ?? undefined;
    lineup.minutesPlayed = minutesPlayed;

    return this.repo.save(lineup);
  }

  private async resolveLineup(input: SetLineupMinutesCommand['input']) {
    if (input.lineupId) {
      const found = await this.repo.findOne({ where: { id: input.lineupId } });
      if (!found) throw new NotFoundException(`Lineup ${input.lineupId} not found`);
      return found;
    }

    if (input.matchId && input.playerId) {
      const found = await this.repo.findOne({
        where: { matchId: input.matchId, playerId: input.playerId },
      });
      if (!found) {
        throw new NotFoundException(
          `No lineup row for player ${input.playerId} in match ${input.matchId}`,
        );
      }
      return found;
    }

    throw new BadRequestException('Provide either lineupId, or both matchId and playerId');
  }
}
