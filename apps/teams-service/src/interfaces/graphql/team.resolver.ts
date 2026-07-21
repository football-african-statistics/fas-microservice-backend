import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetTeamsQuery } from '../../application/queries/team/get-teams.query';
import { GetTeamByIdQuery } from '../../application/queries/team/get-team-by-id.query';
import { CreateTeamCommand } from '../../application/commands/team/create-team.command';
import { UpdateTeamCommand } from '../../application/commands/team/update-team.command';
import { DeleteTeamCommand } from '../../application/commands/team/delete-team.command';
import { CreateTeamInput } from './inputs/create-team.input';
import { UpdateTeamInput } from './inputs/update-team.input';
import { TeamType } from './types/team.type';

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
    description: 'List all teams (paginated)',
  })
  async getTeams(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetTeamsQuery(page, limit));
  }

  @Query(() => TeamType, {
    name: 'team',
    nullable: true,
    description: 'Get a single team by ID',
  })
  async getTeam(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetTeamByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => TeamType, {
    name: 'teamCreate',
    description: 'Create a new team. Requires SUPER_ADMIN.',
  })
  async teamCreate(@Args('input') input: CreateTeamInput) {
    return this.commandBus.execute(new CreateTeamCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => TeamType, {
    name: 'teamUpdate',
    description: 'Update a team. Requires SUPER_ADMIN.',
  })
  async teamUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateTeamInput,
  ) {
    return this.commandBus.execute(
      new UpdateTeamCommand(
        id,
        input.name,
        input.federationId,
        input.logoUrl,
        input.isNationalTeam,
        input.teamGender,
      ),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'teamDelete',
    description: 'Delete a team. Requires SUPER_ADMIN.',
  })
  async teamDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteTeamCommand(id));
  }
}
