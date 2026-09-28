import { Resolver, Query, Args, ID, Int, ResolveField, Parent } from '@nestjs/graphql';
import { QueryBus } from '@nestjs/cqrs';

import { GetTeamFormQuery } from '@application/queries/team-form/get-team-form.query';
import { TeamFormType, TeamFormResultType } from '@interfaces/graphql/types/team-form.type';
import { TeamReference } from '@interfaces/graphql/types/references.type';

@Resolver(() => TeamFormResultType)
export class TeamFormResultResolver {
  @ResolveField(() => TeamReference, {
    description: 'Opponent team entity (resolved by teams subgraph)',
  })
  opponent(@Parent() row: TeamFormResultType): TeamReference {
    return { id: row.opponentTeamId };
  }
}

@Resolver(() => TeamFormType)
export class TeamFormResolver {
  constructor(private readonly queryBus: QueryBus) {}

  @Query(() => TeamFormType, {
    name: 'teamForm',
    description: "A team's recent form (last N finished matches) within a stage",
  })
  async getTeamForm(
    @Args('stageId', { type: () => ID }) stageId: string,
    @Args('teamId', { type: () => ID }) teamId: string,
    @Args('last', { type: () => Int, nullable: true, defaultValue: 5 }) last: number,
  ) {
    return this.queryBus.execute(new GetTeamFormQuery(stageId, teamId, last));
  }

  @ResolveField(() => TeamReference, { description: 'Team entity (resolved by teams subgraph)' })
  team(@Parent() row: TeamFormType): TeamReference {
    return { id: row.teamId };
  }
}
