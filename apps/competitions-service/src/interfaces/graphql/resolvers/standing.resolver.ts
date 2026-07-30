import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { GetStandingsQuery } from '@application/queries/standing/get-standings.query';
import { StandingType } from '@interfaces/graphql/types/standing.type';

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
}
