import { Resolver, Query, Args, Mutation, ID, Int, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated } from '@fas/shared';

import { CompetitionsArgs } from '@interfaces/graphql/args/competitions.args';
import { GetCompetitionsQuery } from '@application/queries/competition/get-competitions.query';
import { GetCompetitionByIdQuery } from '@application/queries/competition/get-competition-by-id.query';
import { SearchCompetitionsQuery } from '@application/queries/competition/search-competitions.query';
import { CreateCompetitionCommand } from '@application/commands/competition/create-competition.command';
import { UpdateCompetitionCommand } from '@application/commands/competition/update-competition.command';
import { DeleteCompetitionCommand } from '@application/commands/competition/delete-competition.command';
import { CreateCompetitionInput } from '@interfaces/graphql/inputs/create-competition.input';
import { UpdateCompetitionInput } from '@interfaces/graphql/inputs/update-competition.input';
import { CompetitionType } from '@interfaces/graphql/types/competition.type';

@ObjectType()
class CompetitionsResponse extends Paginated(CompetitionType) {}

@Resolver(() => CompetitionType)
export class CompetitionResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => CompetitionsResponse, {
    name: 'competitions',
    description: 'List competitions, optionally filtered by name or division level',
  })
  async getCompetitions(@Args() args: CompetitionsArgs) {
    return this.queryBus.execute(Object.assign(new GetCompetitionsQuery(), args));
  }

  @Query(() => CompetitionType, {
    name: 'competition',
    nullable: true,
    description: 'Get a single competition by ID',
  })
  async getCompetition(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetCompetitionByIdQuery(id));
  }

  @Query(() => [CompetitionType], {
    name: 'competitionsSearch',
    description: 'Global search entry point: competitions matching the query by name.',
  })
  async competitionsSearch(
    @Args('query') term: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 10 }) limit: number,
  ) {
    return this.queryBus.execute(new SearchCompetitionsQuery(term, limit));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CompetitionType, {
    name: 'competitionCreate',
    description: 'Create a new competition. Requires SUPER_ADMIN.',
  })
  async competitionCreate(@Args('input') input: CreateCompetitionInput) {
    return this.commandBus.execute(new CreateCompetitionCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => CompetitionType, {
    name: 'competitionUpdate',
    description: 'Update a competition. Requires SUPER_ADMIN.',
  })
  async competitionUpdate(@Args('input') input: UpdateCompetitionInput) {
    return this.commandBus.execute(new UpdateCompetitionCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'competitionDelete',
    description: 'Delete a competition. Requires SUPER_ADMIN.',
  })
  async competitionDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteCompetitionCommand(id));
  }
}
