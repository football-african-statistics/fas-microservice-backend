import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { UpsertPlayerMatchStatisticCommand } from '@application/commands/player-match-statistic/upsert-player-match-statistic.command';
import { GetPlayerMatchStatisticsQuery } from '@application/queries/player-match-statistic/get-player-match-statistics.query';
import { GetPlayerSeasonStatsQuery } from '@application/queries/player-match-statistic/get-player-season-stats.query';
import { UpsertPlayerMatchStatisticInput } from '@interfaces/graphql/inputs/upsert-player-match-statistic.input';
import { PlayerMatchStatisticType } from '@interfaces/graphql/types/player-match-statistic.type';
import { PlayerSeasonStatsType } from '@interfaces/graphql/types/player-season-stats.type';

@Resolver(() => PlayerMatchStatisticType)
export class PlayerMatchStatisticResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Query(() => [PlayerMatchStatisticType], {
    name: 'playerMatchStatistics',
    description: "All players' individual statistics for a match (match detail)",
  })
  async getPlayerMatchStatistics(@Args('matchId', { type: () => ID }) matchId: string) {
    return this.queryBus.execute(new GetPlayerMatchStatisticsQuery(matchId));
  }

  @Query(() => PlayerSeasonStatsType, {
    name: 'playerSeasonStats',
    description: "A player's aggregated statistics across a season (player profile)",
  })
  async getPlayerSeasonStats(
    @Args('seasonId', { type: () => ID }) seasonId: string,
    @Args('playerId', { type: () => ID }) playerId: string,
  ) {
    return this.queryBus.execute(new GetPlayerSeasonStatsQuery(seasonId, playerId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => PlayerMatchStatisticType, {
    name: 'playerMatchStatisticUpsert',
    description:
      'Create or update a player individual statistics row for a match. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async playerMatchStatisticUpsert(@Args('input') input: UpsertPlayerMatchStatisticInput) {
    return this.commandBus.execute(new UpsertPlayerMatchStatisticCommand(input));
  }
}
