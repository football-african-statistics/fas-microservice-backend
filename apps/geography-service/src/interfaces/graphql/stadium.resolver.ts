import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetStadiumsQuery } from '@application/queries/stadium/get-stadiums.query';
import { GetStadiumByIdQuery } from '@application/queries/stadium/get-stadium-by-id.query';
import { CreateStadiumCommand } from '@application/commands/stadium/create-stadium.command';
import { UpdateStadiumCommand } from '@application/commands/stadium/update-stadium.command';
import { DeleteStadiumCommand } from '@application/commands/stadium/delete-stadium.command';
import { CreateStadiumInput } from '@interfaces/graphql/inputs/stadium/create-stadium.input';
import { UpdateStadiumInput } from '@interfaces/graphql/inputs/stadium/update-stadium.input';
import { StadiumType } from '@interfaces/graphql/types/stadium.type';

@ObjectType()
class StadiumsResponse extends Paginated(StadiumType) {}

@Resolver(() => StadiumType)
export class StadiumResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => StadiumsResponse, {
    name: 'stadiums',
    description: 'List all stadiums (paginated)',
  })
  async getStadiums(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetStadiumsQuery(page, limit));
  }

  @Query(() => StadiumType, {
    name: 'stadium',
    nullable: true,
    description: 'Get a single stadium by ID',
  })
  async getStadium(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetStadiumByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => StadiumType, {
    name: 'stadiumCreate',
    description: 'Create a new stadium. Requires SUPER_ADMIN.',
  })
  async stadiumCreate(@Args('input') input: CreateStadiumInput) {
    return this.commandBus.execute(new CreateStadiumCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => StadiumType, {
    name: 'stadiumUpdate',
    description: 'Update a stadium. Requires SUPER_ADMIN.',
  })
  async stadiumUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateStadiumInput,
  ) {
    return this.commandBus.execute(
      new UpdateStadiumCommand(id, input.name, input.cityId, input.capacity),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'stadiumDelete',
    description: 'Delete a stadium. Requires SUPER_ADMIN.',
  })
  async stadiumDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteStadiumCommand(id));
  }
}
