import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetStagesQuery } from '@application/queries/stage/get-stages.query';
import { GetStageByIdQuery } from '@application/queries/stage/get-stage-by-id.query';
import { CreateStageCommand } from '@application/commands/stage/create-stage.command';
import { UpdateStageCommand } from '@application/commands/stage/update-stage.command';
import { DeleteStageCommand } from '@application/commands/stage/delete-stage.command';
import { CreateStageInput } from '@interfaces/graphql/inputs/create-stage.input';
import { UpdateStageInput } from '@interfaces/graphql/inputs/update-stage.input';
import { StageType } from '@interfaces/graphql/types/stage.type';

@ObjectType()
class StagesResponse extends Paginated(StageType) {}

@Resolver(() => StageType)
export class StageResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => StagesResponse, {
    name: 'stages',
    description: 'List all stages',
  })
  async getStages(
    @Args() pagination: PaginationArgs,
    @Args('competitionId', { type: () => ID, nullable: true }) competitionId?: string,
  ) {
    return this.queryBus.execute(
      Object.assign(new GetStagesQuery(), pagination, { competitionId }),
    );
  }

  @Query(() => StageType, {
    name: 'stage',
    nullable: true,
    description: 'Get a single stage by ID',
  })
  async getStage(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetStageByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => StageType, {
    name: 'stageCreate',
    description: 'Create a new stage. Requires SUPER_ADMIN.',
  })
  async stageCreate(@Args('input') input: CreateStageInput) {
    return this.commandBus.execute(new CreateStageCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => StageType, {
    name: 'stageUpdate',
    description: 'Update a stage. Requires SUPER_ADMIN.',
  })
  async stageUpdate(@Args('input') input: UpdateStageInput) {
    return this.commandBus.execute(new UpdateStageCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'stageDelete',
    description: 'Delete a stage. Requires SUPER_ADMIN.',
  })
  async stageDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteStageCommand(id));
  }
}
