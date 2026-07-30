import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetSeasonsQuery } from '@application/queries/season/get-seasons.query';
import { GetSeasonByIdQuery } from '@application/queries/season/get-season-by-id.query';
import { CreateSeasonCommand } from '@application/commands/season/create-season.command';
import { UpdateSeasonCommand } from '@application/commands/season/update-season.command';
import { DeleteSeasonCommand } from '@application/commands/season/delete-season.command';
import { CreateSeasonInput } from '@interfaces/graphql/inputs/create-season.input';
import { UpdateSeasonInput } from '@interfaces/graphql/inputs/update-season.input';
import { SeasonType } from '@interfaces/graphql/types/season.type';

@ObjectType()
class SeasonsResponse extends Paginated(SeasonType) {}

@Resolver(() => SeasonType)
export class SeasonResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => SeasonsResponse, {
    name: 'seasons',
    description: 'List all seasons',
  })
  async getSeasons(@Args() pagination: PaginationArgs) {
    return this.queryBus.execute(Object.assign(new GetSeasonsQuery(), pagination));
  }

  @Query(() => SeasonType, {
    name: 'season',
    nullable: true,
    description: 'Get a single season by ID',
  })
  async getSeason(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetSeasonByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => SeasonType, {
    name: 'seasonCreate',
    description: 'Create a new season. Requires SUPER_ADMIN.',
  })
  async seasonCreate(@Args('input') input: CreateSeasonInput) {
    return this.commandBus.execute(new CreateSeasonCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => SeasonType, {
    name: 'seasonUpdate',
    description: 'Update a season. Requires SUPER_ADMIN.',
  })
  async seasonUpdate(@Args('input') input: UpdateSeasonInput) {
    return this.commandBus.execute(new UpdateSeasonCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'seasonDelete',
    description: 'Delete a season. Requires SUPER_ADMIN.',
  })
  async seasonDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteSeasonCommand(id));
  }
}
