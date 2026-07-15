import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginatedSearchArgs } from '@fas/shared';
import { ContinentType } from '@interfaces/graphql/types/continent.type';
import { GetContinentsQuery } from '@application/queries/continent/get-continents.query';
import { GetContinentByIdQuery } from '@application/queries/continent/get-continent-by-id.query';
import { CreateContinentInput } from '@interfaces/graphql/inputs/continent/create-continent.input';
import { CreateContinentCommand } from '@application/commands/continent/create-continent.command';
import { UpdateContinentInput } from '@interfaces/graphql/inputs/continent/update-continent.input';
import { UpdateContinentCommand } from '@application/commands/continent/update-continent.command';
import { DeleteContinentCommand } from '@application/commands/continent/delete-continent.command';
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
  async getContinents(@Args() { page, limit, name }: PaginatedSearchArgs) {
    return this.queryBus.execute(new GetContinentsQuery(page, limit, name));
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
    return this.commandBus.execute(new CreateContinentCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => ContinentType, {
    name: 'continentUpdate',
    description: 'Update an existing continent. Requires SUPER_ADMIN.',
  })
  async continentUpdate(@Args('input') input: UpdateContinentInput) {
    return this.commandBus.execute(new UpdateContinentCommand(input));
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
