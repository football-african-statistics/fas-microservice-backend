import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetCoachTacticalAttributesQuery } from '../../application/queries/coach-tactical-attribute/get-coach-tactical-attributes.query';
import { GetCoachTacticalAttributeByIdQuery } from '../../application/queries/coach-tactical-attribute/get-coach-tactical-attribute-by-id.query';
import { CreateCoachTacticalAttributeCommand } from '../../application/commands/coach-tactical-attribute/create-coach-tactical-attribute.command';
import { UpdateCoachTacticalAttributeCommand } from '../../application/commands/coach-tactical-attribute/update-coach-tactical-attribute.command';
import { DeleteCoachTacticalAttributeCommand } from '../../application/commands/coach-tactical-attribute/delete-coach-tactical-attribute.command';
import { CreateCoachTacticalAttributeInput } from './inputs/create-coach-tactical-attribute.input';
import { UpdateCoachTacticalAttributeInput } from './inputs/update-coach-tactical-attribute.input';
import { CoachTacticalAttributeType } from './types/coach-tactical-attribute.type';

@ObjectType()
class CoachTacticalAttributesResponse extends Paginated(CoachTacticalAttributeType) {}

@Resolver(() => CoachTacticalAttributeType)
export class CoachTacticalAttributeResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => CoachTacticalAttributesResponse, {
    name: 'coachTacticalAttributes',
    description: 'List all coach tactical attributes (paginated)',
  })
  async getCoachTacticalAttributes(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetCoachTacticalAttributesQuery(page, limit));
  }

  @Query(() => CoachTacticalAttributeType, {
    name: 'coachTacticalAttribute',
    nullable: true,
    description: 'Get a single coach tactical attribute by ID',
  })
  async getCoachTacticalAttribute(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetCoachTacticalAttributeByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachTacticalAttributeType, {
    name: 'coachTacticalAttributeCreate',
    description: 'Create a new coach tactical attribute. Requires SUPER_ADMIN.',
  })
  async coachTacticalAttributeCreate(@Args('input') input: CreateCoachTacticalAttributeInput) {
    return this.commandBus.execute(new CreateCoachTacticalAttributeCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CoachTacticalAttributeType, {
    name: 'coachTacticalAttributeUpdate',
    description: 'Update a coach tactical attribute. Requires SUPER_ADMIN.',
  })
  async coachTacticalAttributeUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateCoachTacticalAttributeInput,
  ) {
    return this.commandBus.execute(
      new UpdateCoachTacticalAttributeCommand(
        id,
        input.code,
        input.displayName,
        input.description,
        input.isActive,
      ),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'coachTacticalAttributeDelete',
    description: 'Delete a coach tactical attribute. Requires SUPER_ADMIN.',
  })
  async coachTacticalAttributeDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteCoachTacticalAttributeCommand(id));
  }
}
