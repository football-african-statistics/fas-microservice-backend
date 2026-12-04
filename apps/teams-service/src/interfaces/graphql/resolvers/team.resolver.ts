import { Resolver, Query, Args, Mutation, ID, ObjectType, ResolveReference } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, CurrentUser } from '@fas/shared';

import { TeamsArgs } from '@interfaces/graphql/args/teams.args';
import { GetTeamsQuery } from '@application/queries/team/get-teams.query';
import { GetTeamByIdQuery } from '@application/queries/team/get-team-by-id.query';
import { GetMyTeamsQuery } from '@application/queries/team/get-my-teams.query';
import { CreateTeamCommand } from '@application/commands/team/create-team.command';
import { UpdateTeamCommand } from '@application/commands/team/update-team.command';
import { DeleteTeamCommand } from '@application/commands/team/delete-team.command';
import { LinkTeamUserCommand } from '@application/commands/team/link-team-user.command';
import { CreateTeamInput } from '@interfaces/graphql/inputs/create-team.input';
import { UpdateTeamInput } from '@interfaces/graphql/inputs/update-team.input';
import { TeamType } from '@interfaces/graphql/types/team.type';

@ObjectType()
class TeamsResponse extends Paginated(TeamType) {}

@Resolver(() => TeamType)
export class TeamResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => TeamsResponse, {
    name: 'teams',
    description: 'List all teams ',
  })
  async getTeams(@Args() args: TeamsArgs) {
    return this.queryBus.execute(Object.assign(new GetTeamsQuery(), args));
  }

  @Query(() => TeamType, {
    name: 'team',
    nullable: true,
    description: 'Get a single team by ID',
  })
  async getTeam(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetTeamByIdQuery(id));
  }

  /**
   * Federation entity resolver: lets other subgraphs (e.g. competitions) return
   * a `{ __typename: 'TeamType', id }` reference and have the gateway hydrate
   * the full team here. Returns null if the id is unknown.
   */
  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return this.queryBus.execute(new GetTeamByIdQuery(reference.id));
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => [TeamType], {
    name: 'myTeams',
    description: 'List the teams managed by the authenticated account (empty if none).',
  })
  async getMyTeams(@CurrentUser() user: { sub: string }) {
    return this.queryBus.execute(new GetMyTeamsQuery(user.sub));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => TeamType, {
    name: 'teamLinkUser',
    description:
      'Link (or unlink, when userId is null) a team to a manager account (Cognito sub). Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async teamLinkUser(
    @Args('teamId', { type: () => ID }) teamId: string,
    @Args('userId', { type: () => String, nullable: true }) userId?: string,
  ) {
    return this.commandBus.execute(new LinkTeamUserCommand(teamId, userId ?? null));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => TeamType, {
    name: 'teamCreate',
    description: 'Create a new team. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async teamCreate(@Args('input') input: CreateTeamInput) {
    return this.commandBus.execute(new CreateTeamCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => TeamType, {
    name: 'teamUpdate',
    description: 'Update a team. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async teamUpdate(@Args('input') input: UpdateTeamInput) {
    return this.commandBus.execute(new UpdateTeamCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'teamDelete',
    description: 'Delete a team. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async teamDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteTeamCommand(id));
  }
}
