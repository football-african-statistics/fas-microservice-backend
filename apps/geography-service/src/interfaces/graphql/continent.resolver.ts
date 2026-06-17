import { Resolver, Query, Args, Mutation, ID, Int, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated } from '@fas/shared';
import { ContinentType } from './types/continent.type';
import { GetContinentsQuery } from '../../application/queries/get-continents.query';
import { GetContinentByIdQuery } from '../../application/queries/get-continent-by-id.query';
import { CreateContinentCommand } from '../../application/commands/create-continent.command';
import { UpdateContinentCommand } from '../../application/commands/update-continent.command';
import { DeleteContinentCommand } from '../../application/commands/delete-continent.command';
import { CreateContinentInput } from './inputs/create-continent.input';
import { UpdateContinentInput } from './inputs/update-continent.input';

@ObjectType()
class ContinentsResponse extends Paginated(ContinentType) {}

@Resolver(() => ContinentType)
export class ContinentResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => ContinentsResponse, {
    name: 'continents',
    description: 'List all continents (paginated)',
  })
  async getContinents(
    @Args('page', { type: () => Int, defaultValue: 1 }) page: number,
    @Args('limit', { type: () => Int, defaultValue: 20 }) limit: number,
  ) {
    return this.queryBus.execute(new GetContinentsQuery(page, limit));
  }

  @Query(() => ContinentType, {
    name: 'continent',
    nullable: true,
    description: 'Get a single continent by ID',
  })
  async getContinent(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetContinentByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => ContinentType, {
    name: 'continentCreate',
    description: 'Create a new continent. Requires SUPER_ADMIN.',
  })
  async continentCreate(@Args('input') input: CreateContinentInput) {
    return this.commandBus.execute(new CreateContinentCommand(input.name, input.code));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => ContinentType, {
    name: 'continentUpdate',
    description: 'Update an existing continent. Requires SUPER_ADMIN.',
  })
  async continentUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateContinentInput,
  ) {
    return this.commandBus.execute(new UpdateContinentCommand(id, input.name, input.code));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'continentDelete',
    description: 'Delete a continent by ID. Requires SUPER_ADMIN.',
  })
  async continentDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteContinentCommand(id));
  }
}
