import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { GetNationalTeamSquadQuery } from '@application/queries/squad/get-national-team-squad.query';
import { NationalTeamSquadType } from '@interfaces/graphql/types/national-team-squad.type';

@Resolver(() => NationalTeamSquadType)
export class SquadResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => NationalTeamSquadType, {
    name: 'nationalTeamSquad',
    description:
      'A national team squad grouped by position, with coach, captain, caps, market values, AFCON history and FIFA ranking',
  })
  async getNationalTeamSquad(@Args('teamId', { type: () => ID }) teamId: string) {
    return this.queryBus.execute(new GetNationalTeamSquadQuery(teamId));
  }
}
