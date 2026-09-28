import { Resolver, Query, Args, ID, Int, ResolveField, Parent } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { GetTopMinutesQuery } from '@application/queries/top-minutes/get-top-minutes.query';
import { TopMinutesPlayerType } from '@interfaces/graphql/types/top-minutes-player.type';
import { TeamReference, PlayerReference } from '@interfaces/graphql/types/references.type';

@Resolver(() => TopMinutesPlayerType)
export class TopMinutesResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => [TopMinutesPlayerType], {
    name: 'topMinutesPlayers',
    description: 'Players ranked by total minutes played in a stage, ordered desc',
  })
  async getTopMinutesPlayers(
    @Args('stageId', { type: () => ID }) stageId: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit: number,
  ) {
    return this.queryBus.execute(new GetTopMinutesQuery(stageId, limit));
  }

  @ResolveField(() => PlayerReference, {
    description: 'Player entity (resolved by teams subgraph)',
  })
  player(@Parent() row: TopMinutesPlayerType): PlayerReference {
    return { id: row.playerId };
  }

  @ResolveField(() => TeamReference, { description: 'Team entity (resolved by teams subgraph)' })
  team(@Parent() row: TopMinutesPlayerType): TeamReference {
    return { id: row.teamId };
  }
}
