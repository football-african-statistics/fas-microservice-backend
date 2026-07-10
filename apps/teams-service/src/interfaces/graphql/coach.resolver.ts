import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetCoachesQuery } from '../../application/queries/coach/get-coaches.query';
import { GetCoachByIdQuery } from '../../application/queries/coach/get-coach-by-id.query';
import { CreateCoachCommand } from '../../application/commands/coach/create-coach.command';
import { UpdateCoachCommand } from '../../application/commands/coach/update-coach.command';
import { DeleteCoachCommand } from '../../application/commands/coach/delete-coach.command';
import { CreateCoachInput } from './inputs/create-coach.input';
import { UpdateCoachInput } from './inputs/update-coach.input';
import { CoachType } from './types/coach.type';

@ObjectType()
class CoachesResponse extends Paginated(CoachType) {}

@Resolver(() => CoachType)
export class CoachResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => CoachesResponse, {
    name: 'coaches',
    description: 'List all coaches (paginated)',
  })
  async getCoaches(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetCoachesQuery(page, limit));
  }

  @Query(() => CoachType, {
    name: 'coach',
    nullable: true,
    description: 'Get a single coach by ID',
  })
  async getCoach(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetCoachByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachType, {
    name: 'coachCreate',
    description: 'Create a new coach. Requires SUPER_ADMIN.',
  })
  async coachCreate(@Args('input') input: CreateCoachInput) {
    return this.commandBus.execute(new CreateCoachCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachType, {
    name: 'coachUpdate',
    description: 'Update a coach. Requires SUPER_ADMIN.',
  })
  async coachUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateCoachInput,
  ) {
    return this.commandBus.execute(
      new UpdateCoachCommand(
        id,
        input.firstName,
        input.lastName,
        input.dateOfBirth,
        input.nationality,
        input.languages,
        input.licenseType,
        input.currentTeamId,
        input.contractUntil,
        input.assistantName,
      ),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'coachDelete',
    description: 'Delete a coach. Requires SUPER_ADMIN.',
  })
  async coachDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteCoachCommand(id));
  }
}
