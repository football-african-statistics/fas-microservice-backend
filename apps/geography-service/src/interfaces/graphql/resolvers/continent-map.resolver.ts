import { Resolver, Query, Args } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';
import { GetContinentMapQuery } from '@application/queries/continent-map/get-continent-map.query';
import { CountryStatsType } from '@interfaces/graphql/types/country-stats.type';

@Resolver()
export class ContinentMapResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => [CountryStatsType], {
    name: 'continentMap',
    description:
      'Get all countries with stats for the continent map. Optionally filter by continent code.',
  })
  async getContinentMap(
    @Args('continentCode', { nullable: true, description: 'Filter by continent code (e.g. AF)' })
    continentCode?: string,
  ): Promise<CountryStatsType[]> {
    const results = await this.queryBus.execute(new GetContinentMapQuery(continentCode));
    return results.map((r: any) => ({
      id: r._id,
      name: r.name,
      isoCode: r.isoCode,
      flagUrl: r.flagUrl,
      cafMember: r.cafMember,
      continentCode: r.continentCode,
      slug: r.slug,
      totalClubs: r.totalClubs,
      totalPlayers: r.totalPlayers,
      totalDivisions: r.totalDivisions,
      topDivisionClubs: r.topDivisionClubs ?? null,
    }));
  }
}
