import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UseGuards } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { MatchLineupType } from '@interfaces/graphql/types/match-lineup.type';
import { SetLineupMinutesInput } from '@interfaces/graphql/inputs/set-lineup-minutes.input';
import { SetLineupMinutesCommand } from '@application/commands/match-lineup/set-lineup-minutes.command';

@Resolver(() => MatchLineupType)
export class MatchLineupResolver {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly repo: Repository<MatchLineupOrmEntity>,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => [MatchLineupType], {
    name: 'matchLineups',
    description: "List a match's lineup (starters + substitutes for both teams)",
  })
  async getMatchLineups(
    @Args('matchId', { type: () => ID }) matchId: string,
  ): Promise<MatchLineupOrmEntity[]> {
    return this.repo.find({
      where: { matchId },
      order: { role: 'ASC', shirtNumber: 'ASC' },
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchLineupType, {
    name: 'matchLineupSetMinutes',
    description:
      "Register a player's minutes played in a match (computes minutesPlayed). Requires SUPER_ADMIN.",
  })
  async matchLineupSetMinutes(@Args('input') input: SetLineupMinutesInput) {
    return this.commandBus.execute(new SetLineupMinutesCommand(input));
  }
}
