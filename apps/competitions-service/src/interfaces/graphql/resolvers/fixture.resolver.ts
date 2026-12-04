import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetFixturesQuery } from '@application/queries/fixture/get-fixtures.query';
import { GetFixtureByIdQuery } from '@application/queries/fixture/get-fixture-by-id.query';
import { CreateFixtureCommand } from '@application/commands/fixture/create-fixture.command';
import { UpdateFixtureCommand } from '@application/commands/fixture/update-fixture.command';
import { DeleteFixtureCommand } from '@application/commands/fixture/delete-fixture.command';
import { CreateFixtureInput } from '@interfaces/graphql/inputs/create-fixture.input';
import { UpdateFixtureInput } from '@interfaces/graphql/inputs/update-fixture.input';
import { FixtureType } from '@interfaces/graphql/types/fixture.type';

@ObjectType()
class FixturesResponse extends Paginated(FixtureType) {}

@Resolver(() => FixtureType)
export class FixtureResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => FixturesResponse, {
    name: 'fixtures',
    description: 'List all fixtures',
  })
  async getFixtures(
    @Args() pagination: PaginationArgs,
    @Args('stageId', { type: () => ID, nullable: true }) stageId?: string,
  ) {
    return this.queryBus.execute(Object.assign(new GetFixturesQuery(), pagination, { stageId }));
  }

  @Query(() => FixtureType, {
    name: 'fixture',
    nullable: true,
    description: 'Get a single fixture by ID',
  })
  async getFixture(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetFixtureByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FixtureType, {
    name: 'fixtureCreate',
    description: 'Create a new fixture. Requires SUPER_ADMIN.',
  })
  async fixtureCreate(@Args('input') input: CreateFixtureInput) {
    return this.commandBus.execute(new CreateFixtureCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => FixtureType, {
    name: 'fixtureUpdate',
    description: 'Update a fixture. Requires SUPER_ADMIN.',
  })
  async fixtureUpdate(@Args('input') input: UpdateFixtureInput) {
    return this.commandBus.execute(new UpdateFixtureCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'fixtureDelete',
    description: 'Delete a fixture. Requires SUPER_ADMIN.',
  })
  async fixtureDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteFixtureCommand(id));
  }
}
