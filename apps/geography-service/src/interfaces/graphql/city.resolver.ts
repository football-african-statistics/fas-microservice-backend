import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetCitiesQuery } from '@application/queries/city/get-cities.query';
import { GetCityByIdQuery } from '@application/queries/city/get-city-by-id.query';
import { CreateCityCommand } from '@application/commands/city/create-city.command';
import { UpdateCityCommand } from '@application/commands/city/update-city.command';
import { DeleteCityCommand } from '@application/commands/city/delete-city.command';
import { CreateCityInput } from '@interfaces/graphql/inputs/city/create-city.input';
import { UpdateCityInput } from '@interfaces/graphql/inputs/city/update-city.input';
import { CityType } from '@interfaces/graphql/types/city.type';

@ObjectType()
class CitiesResponse extends Paginated(CityType) {}

@Resolver(() => CityType)
export class CityResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => CitiesResponse, {
    name: 'cities',
    description: 'List all cities (paginated)',
  })
  async getCities(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetCitiesQuery(page, limit));
  }

  @Query(() => CityType, {
    name: 'city',
    nullable: true,
    description: 'Get a single city by ID',
  })
  async getCity(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetCityByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CityType, {
    name: 'cityCreate',
    description: 'Create a new city. Requires SUPER_ADMIN.',
  })
  async cityCreate(@Args('input') input: CreateCityInput) {
    return this.commandBus.execute(new CreateCityCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CityType, {
    name: 'cityUpdate',
    description: 'Update a city. Requires SUPER_ADMIN.',
  })
  async cityUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateCityInput,
  ) {
    return this.commandBus.execute(new UpdateCityCommand(id, input.name, input.countryId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'cityDelete',
    description: 'Delete a city. Requires SUPER_ADMIN.',
  })
  async cityDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteCityCommand(id));
  }
}
