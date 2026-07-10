import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetCoachHistoriesQuery } from '../../application/queries/coach-history/get-coach-histories.query';
import { GetCoachHistoryByIdQuery } from '../../application/queries/coach-history/get-coach-history-by-id.query';
import { CreateCoachHistoryCommand } from '../../application/commands/coach-history/create-coach-history.command';
import { UpdateCoachHistoryCommand } from '../../application/commands/coach-history/update-coach-history.command';
import { DeleteCoachHistoryCommand } from '../../application/commands/coach-history/delete-coach-history.command';
import { CreateCoachHistoryInput } from './inputs/create-coach-history.input';
import { UpdateCoachHistoryInput } from './inputs/update-coach-history.input';
import { CoachHistoryType } from './types/coach-history.type';

@ObjectType()
class CoachHistoriesResponse extends Paginated(CoachHistoryType) {}

@Resolver(() => CoachHistoryType)
export class CoachHistoryResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => CoachHistoriesResponse, {
    name: 'coachHistories',
    description: 'List all coach history entries (paginated)',
  })
  async getCoachHistories(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetCoachHistoriesQuery(page, limit));
  }

  @Query(() => CoachHistoryType, {
    name: 'coachHistory',
    nullable: true,
    description: 'Get a single coach history entry by ID',
  })
  async getCoachHistory(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetCoachHistoryByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachHistoryType, {
    name: 'coachHistoryCreate',
    description: 'Create a new coach history entry. Requires SUPER_ADMIN.',
  })
  async coachHistoryCreate(@Args('input') input: CreateCoachHistoryInput) {
    return this.commandBus.execute(new CreateCoachHistoryCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachHistoryType, {
    name: 'coachHistoryUpdate',
    description: 'Update a coach history entry. Requires SUPER_ADMIN.',
  })
  async coachHistoryUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateCoachHistoryInput,
  ) {
    return this.commandBus.execute(
      new UpdateCoachHistoryCommand(
        id,
        input.teamName,
        input.countryCode,
        input.role,
        input.startYear,
        input.endYear,
        input.achievementBadge,
      ),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'coachHistoryDelete',
    description: 'Delete a coach history entry. Requires SUPER_ADMIN.',
  })
  async coachHistoryDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteCoachHistoryCommand(id));
  }
}
