import { Resolver, Query, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { GetStandingsQuery } from '@application/queries/standing/get-standings.query';
import { StandingType } from '@interfaces/graphql/types/standing.type';
import { TeamReference } from '@interfaces/graphql/types/references.type';

@Resolver(() => StandingType)
export class StandingResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => [StandingType], {
    name: 'standings',
    description: 'Get standings for a stage ordered by points',
  })
  async getStandings(@Args('stageId', { type: () => ID }) stageId: string) {
    return this.queryBus.execute(new GetStandingsQuery(stageId));
  }

  /** Federated reference: the gateway resolves team fields via the teams subgraph. */
  @ResolveField(() => TeamReference, { description: 'Team entity (resolved by teams subgraph)' })
  team(@Parent() standing: StandingType): TeamReference {
    return { id: standing.teamId };
  }
}
