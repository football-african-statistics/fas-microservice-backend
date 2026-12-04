import { Resolver, Query, Args, Int } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { SearchResultsType } from '@interfaces/graphql/types/search-results.type';
import { SearchQuery } from '@application/queries/search/search.query';

@Resolver()
export class SearchResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => SearchResultsType, {
    name: 'search',
    description: 'Global search across players, teams and coaches (by name).',
  })
  async search(
    @Args('query') term: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 10 }) limit: number,
  ) {
    return this.queryBus.execute(new SearchQuery(term, limit));
  }
}
