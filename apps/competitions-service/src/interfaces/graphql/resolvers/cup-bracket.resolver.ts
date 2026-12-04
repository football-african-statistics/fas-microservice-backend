import { Resolver, Query, Mutation, Args, ID, ResolveField, Parent } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { GenerateCupBracketCommand } from '@application/commands/cup-bracket/generate-cup-bracket.command';
import { GetCupBracketQuery } from '@application/queries/cup-bracket/get-cup-bracket.query';
import { GenerateCupBracketInput } from '@interfaces/graphql/inputs/generate-cup-bracket.input';
import { GeneratedBracketType } from '@interfaces/graphql/types/generated-bracket.type';
import { BracketTieType } from '@interfaces/graphql/types/bracket-tie.type';
import { TeamReference } from '@interfaces/graphql/types/references.type';

@Resolver(() => BracketTieType)
export class CupBracketResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Query(() => [BracketTieType], {
    name: 'cupBracket',
    description: "A stage's knockout bracket, ordered by round then position",
  })
  async getCupBracket(@Args('stageId', { type: () => ID }) stageId: string) {
    return this.queryBus.execute(new GetCupBracketQuery(stageId));
  }

  @ResolveField(() => TeamReference, {
    nullable: true,
    description: 'Home team entity (resolved by teams subgraph)',
  })
  homeTeam(@Parent() tie: BracketTieType): TeamReference | null {
    return tie.homeTeamId ? { id: tie.homeTeamId } : null;
  }

  @ResolveField(() => TeamReference, {
    nullable: true,
    description: 'Away team entity (resolved by teams subgraph)',
  })
  awayTeam(@Parent() tie: BracketTieType): TeamReference | null {
    return tie.awayTeamId ? { id: tie.awayTeamId } : null;
  }

  @ResolveField(() => TeamReference, {
    nullable: true,
    description: 'Winner team entity (resolved by teams subgraph)',
  })
  winnerTeam(@Parent() tie: BracketTieType): TeamReference | null {
    return tie.winnerTeamId ? { id: tie.winnerTeamId } : null;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => GeneratedBracketType, {
    name: 'cupBracketGenerate',
    description:
      'Generate a knockout bracket (ties + first-round matches) for a cup stage. Requires SUPER_ADMIN.',
  })
  async cupBracketGenerate(@Args('input') input: GenerateCupBracketInput) {
    return this.commandBus.execute(new GenerateCupBracketCommand(input));
  }
}
