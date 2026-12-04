import {
  Resolver,
  Query,
  Args,
  Mutation,
  ID,
  ObjectType,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated } from '@fas/shared';

import { MatchesArgs } from '@interfaces/graphql/args/matches.args';
import { TeamReference } from '@interfaces/graphql/types/references.type';
import { GetMatchesQuery } from '@application/queries/match/get-matches.query';
import { GetMatchByIdQuery } from '@application/queries/match/get-match-by-id.query';
import { CreateMatchCommand } from '@application/commands/match/create-match.command';
import { UpdateMatchCommand } from '@application/commands/match/update-match.command';
import { DeleteMatchCommand } from '@application/commands/match/delete-match.command';
import { CreateMatchInput } from '@interfaces/graphql/inputs/create-match.input';
import { UpdateMatchInput } from '@interfaces/graphql/inputs/update-match.input';
import { MatchType } from '@interfaces/graphql/types/match.type';

@ObjectType()
class MatchesResponse extends Paginated(MatchType) {}

@Resolver(() => MatchType)
export class MatchResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => MatchesResponse, {
    name: 'matches',
    description: 'List all matches',
  })
  async getMatches(@Args() args: MatchesArgs) {
    return this.queryBus.execute(Object.assign(new GetMatchesQuery(), args));
  }

  @Query(() => MatchType, {
    name: 'match',
    nullable: true,
    description: 'Get a single match by ID',
  })
  async getMatch(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetMatchByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchType, {
    name: 'matchCreate',
    description: 'Create a new match. Requires SUPER_ADMIN.',
  })
  async matchCreate(@Args('input') input: CreateMatchInput) {
    return this.commandBus.execute(new CreateMatchCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchType, {
    name: 'matchUpdate',
    description: 'Update a match. Requires SUPER_ADMIN.',
  })
  async matchUpdate(@Args('input') input: UpdateMatchInput) {
    return this.commandBus.execute(new UpdateMatchCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'matchDelete',
    description: 'Delete a match. Requires SUPER_ADMIN.',
  })
  async matchDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteMatchCommand(id));
  }

  @ResolveField(() => TeamReference, {
    description: 'Home team entity (resolved by teams subgraph)',
  })
  homeTeam(@Parent() match: MatchType): TeamReference {
    return { id: match.homeTeamId };
  }

  @ResolveField(() => TeamReference, {
    description: 'Away team entity (resolved by teams subgraph)',
  })
  awayTeam(@Parent() match: MatchType): TeamReference {
    return { id: match.awayTeamId };
  }
}
