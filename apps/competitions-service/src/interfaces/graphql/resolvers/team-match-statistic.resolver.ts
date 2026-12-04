import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { UpsertTeamMatchStatisticCommand } from '@application/commands/team-match-statistic/upsert-team-match-statistic.command';
import { GetTeamMatchStatisticsQuery } from '@application/queries/team-match-statistic/get-team-match-statistics.query';
import { GetTeamSeasonAveragesQuery } from '@application/queries/team-match-statistic/get-team-season-averages.query';
import { UpsertTeamMatchStatisticInput } from '@interfaces/graphql/inputs/upsert-team-match-statistic.input';
import { TeamMatchStatisticType } from '@interfaces/graphql/types/team-match-statistic.type';
import { TeamSeasonAveragesType } from '@interfaces/graphql/types/team-season-averages.type';

@Resolver(() => TeamMatchStatisticType)
export class TeamMatchStatisticResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Query(() => [TeamMatchStatisticType], {
    name: 'teamMatchStatistics',
    description: "Both teams' collective statistics for a match (match detail)",
  })
  async getTeamMatchStatistics(@Args('matchId', { type: () => ID }) matchId: string) {
    return this.queryBus.execute(new GetTeamMatchStatisticsQuery(matchId));
  }

  @Query(() => TeamSeasonAveragesType, {
    name: 'teamSeasonAverages',
    description: "A team's average collective statistics across a season",
  })
  async getTeamSeasonAverages(
    @Args('seasonId', { type: () => ID }) seasonId: string,
    @Args('teamId', { type: () => ID }) teamId: string,
  ) {
    return this.queryBus.execute(new GetTeamSeasonAveragesQuery(seasonId, teamId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => TeamMatchStatisticType, {
    name: 'teamMatchStatisticUpsert',
    description:
      'Create or update a team collective statistics row for a match. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async teamMatchStatisticUpsert(@Args('input') input: UpsertTeamMatchStatisticInput) {
    return this.commandBus.execute(new UpsertTeamMatchStatisticCommand(input));
  }
}
