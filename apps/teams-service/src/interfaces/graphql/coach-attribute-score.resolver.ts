import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetCoachAttributeScoresQuery } from '../../application/queries/coach-attribute-score/get-coach-attribute-scores.query';
import { GetCoachAttributeScoreByIdQuery } from '../../application/queries/coach-attribute-score/get-coach-attribute-score-by-id.query';
import { CreateCoachAttributeScoreCommand } from '../../application/commands/coach-attribute-score/create-coach-attribute-score.command';
import { UpdateCoachAttributeScoreCommand } from '../../application/commands/coach-attribute-score/update-coach-attribute-score.command';
import { DeleteCoachAttributeScoreCommand } from '../../application/commands/coach-attribute-score/delete-coach-attribute-score.command';
import { CreateCoachAttributeScoreInput } from './inputs/create-coach-attribute-score.input';
import { UpdateCoachAttributeScoreInput } from './inputs/update-coach-attribute-score.input';
import { CoachAttributeScoreType } from './types/coach-attribute-score.type';

@ObjectType()
class CoachAttributeScoresResponse extends Paginated(CoachAttributeScoreType) {}

@Resolver(() => CoachAttributeScoreType)
export class CoachAttributeScoreResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => CoachAttributeScoresResponse, {
    name: 'coachAttributeScores',
    description: 'List all coach attribute scores (paginated)',
  })
  async getCoachAttributeScores(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetCoachAttributeScoresQuery(page, limit));
  }

  @Query(() => CoachAttributeScoreType, {
    name: 'coachAttributeScore',
    nullable: true,
    description: 'Get a single coach attribute score by ID',
  })
  async getCoachAttributeScore(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetCoachAttributeScoreByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachAttributeScoreType, {
    name: 'coachAttributeScoreCreate',
    description: 'Create a new coach attribute score. Requires SUPER_ADMIN.',
  })
  async coachAttributeScoreCreate(@Args('input') input: CreateCoachAttributeScoreInput) {
    return this.commandBus.execute(new CreateCoachAttributeScoreCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachAttributeScoreType, {
    name: 'coachAttributeScoreUpdate',
    description: 'Update a coach attribute score. Requires SUPER_ADMIN.',
  })
  async coachAttributeScoreUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateCoachAttributeScoreInput,
  ) {
    return this.commandBus.execute(
      new UpdateCoachAttributeScoreCommand(id, input.scoreValue, input.isCurrent),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'coachAttributeScoreDelete',
    description: 'Delete a coach attribute score. Requires SUPER_ADMIN.',
  })
  async coachAttributeScoreDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteCoachAttributeScoreCommand(id));
  }
}
