import { Resolver, Query, Args, ID, Int } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { GetTopScorersQuery } from '@application/queries/top-scorer/get-top-scorers.query';
import { TopScorerType } from '@interfaces/graphql/types/top-scorer.type';

@Resolver(() => TopScorerType)
export class TopScorerResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => [TopScorerType], {
    name: 'topScorers',
    description: 'Top scorers table for a stage/league, ordered by goals desc',
  })
  async getTopScorers(
    @Args('stageId', { type: () => ID }) stageId: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit: number,
  ) {
    return this.queryBus.execute(new GetTopScorersQuery(stageId, limit));
  }
}
