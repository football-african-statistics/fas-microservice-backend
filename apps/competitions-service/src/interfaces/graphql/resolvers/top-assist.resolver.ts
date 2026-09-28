import { Resolver, Query, Args, ID, Int, ResolveField, Parent } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { GetTopAssistsQuery } from '@application/queries/top-assist/get-top-assists.query';
import { TopAssistType } from '@interfaces/graphql/types/top-assist.type';
import { TeamReference, PlayerReference } from '@interfaces/graphql/types/references.type';

@Resolver(() => TopAssistType)
export class TopAssistResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => [TopAssistType], {
    name: 'topAssists',
    description: 'Top assists table for a stage/league, ordered by assists desc',
  })
  async getTopAssists(
    @Args('stageId', { type: () => ID }) stageId: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit: number,
  ) {
    return this.queryBus.execute(new GetTopAssistsQuery(stageId, limit));
  }

  @ResolveField(() => PlayerReference, {
    description: 'Player entity (resolved by teams subgraph)',
  })
  player(@Parent() row: TopAssistType): PlayerReference {
    return { id: row.playerId };
  }

  @ResolveField(() => TeamReference, { description: 'Team entity (resolved by teams subgraph)' })
  team(@Parent() row: TopAssistType): TeamReference {
    return { id: row.teamId };
  }
}
