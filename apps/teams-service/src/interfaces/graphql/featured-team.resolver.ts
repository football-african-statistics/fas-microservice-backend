import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetFeaturedTeamsQuery } from '../../application/queries/featured-team/get-featured-teams.query';
import { GetFeaturedTeamByIdQuery } from '../../application/queries/featured-team/get-featured-team-by-id.query';
import { CreateFeaturedTeamCommand } from '../../application/commands/featured-team/create-featured-team.command';
import { UpdateFeaturedTeamCommand } from '../../application/commands/featured-team/update-featured-team.command';
import { DeleteFeaturedTeamCommand } from '../../application/commands/featured-team/delete-featured-team.command';
import { CreateFeaturedTeamInput } from './inputs/create-featured-team.input';
import { UpdateFeaturedTeamInput } from './inputs/update-featured-team.input';
import { FeaturedTeamType } from './types/featured-team.type';

@ObjectType()
class FeaturedTeamsResponse extends Paginated(FeaturedTeamType) {}

@Resolver(() => FeaturedTeamType)
export class FeaturedTeamResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => FeaturedTeamsResponse, {
    name: 'featuredTeams',
    description: 'List all featured teams (paginated)',
  })
  async getFeaturedTeams(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetFeaturedTeamsQuery(page, limit));
  }

  @Query(() => FeaturedTeamType, {
    name: 'featuredTeam',
    nullable: true,
    description: 'Get a single featured team by ID',
  })
  async getFeaturedTeam(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetFeaturedTeamByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FeaturedTeamType, {
    name: 'featuredTeamCreate',
    description: 'Create a new featured team. Requires SUPER_ADMIN.',
  })
  async featuredTeamCreate(@Args('input') input: CreateFeaturedTeamInput) {
    return this.commandBus.execute(new CreateFeaturedTeamCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FeaturedTeamType, {
    name: 'featuredTeamUpdate',
    description: 'Update a featured team. Requires SUPER_ADMIN.',
  })
  async featuredTeamUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateFeaturedTeamInput,
  ) {
    return this.commandBus.execute(
      new UpdateFeaturedTeamCommand(id, input.featuredReason, input.endDate, input.isActive),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'featuredTeamDelete',
    description: 'Delete a featured team. Requires SUPER_ADMIN.',
  })
  async featuredTeamDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteFeaturedTeamCommand(id));
  }
}
