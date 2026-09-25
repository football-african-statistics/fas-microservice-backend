import { Resolver, Query, Mutation, Args, ID, Int } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { AssignRefereeCommand } from '@application/commands/referee-assignment/assign-referee.command';
import { PublishRefereeCrewCommand } from '@application/commands/referee-assignment/publish-referee-crew.command';
import { RemoveRefereeAssignmentCommand } from '@application/commands/referee-assignment/remove-referee-assignment.command';
import { GetMatchRefereeCrewQuery } from '@application/queries/referee-assignment/get-match-referee-crew.query';
import { GetRefereeMatchHistoryQuery } from '@application/queries/referee-assignment/get-referee-match-history.query';
import { AssignRefereeInput } from '@interfaces/graphql/inputs/assign-referee.input';
import { MatchRefereeAssignmentType } from '@interfaces/graphql/types/match-referee-assignment.type';
import { RefereeMatchHistoryType } from '@interfaces/graphql/types/referee-match-history.type';

@Resolver(() => MatchRefereeAssignmentType)
export class RefereeAssignmentResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Query(() => [MatchRefereeAssignmentType], {
    name: 'matchRefereeCrew',
    description: "A match's referee crew (main, assistants, fourth official, VAR), ordered by role",
  })
  async getMatchRefereeCrew(@Args('matchId', { type: () => ID }) matchId: string) {
    return this.queryBus.execute(new GetMatchRefereeCrewQuery(matchId));
  }

  @Query(() => [RefereeMatchHistoryType], {
    name: 'refereeMatchHistory',
    description: 'History of matches officiated by a referee, most recent first',
  })
  async getRefereeMatchHistory(@Args('refereeId', { type: () => ID }) refereeId: string) {
    return this.queryBus.execute(new GetRefereeMatchHistoryQuery(refereeId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchRefereeAssignmentType, {
    name: 'refereeAssign',
    description:
      'Assign a referee to a role in a match crew. Created RESTRICTED. Validates conflicts of interest and double-booking. Requires SUPER_ADMIN.',
  })
  async refereeAssign(@Args('input') input: AssignRefereeInput) {
    return this.commandBus.execute(new AssignRefereeCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Int, {
    name: 'refereeCrewPublish',
    description:
      "Disclose a match's crew: flips RESTRICTED assignments to PUBLISHED. Returns count published. Requires SUPER_ADMIN.",
  })
  async refereeCrewPublish(@Args('matchId', { type: () => ID }) matchId: string) {
    return this.commandBus.execute(new PublishRefereeCrewCommand(matchId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'refereeAssignmentRemove',
    description: 'Remove a referee assignment (free the role slot). Requires SUPER_ADMIN.',
  })
  async refereeAssignmentRemove(@Args('id', { type: () => ID }) id: string) {
    return this.commandBus.execute(new RemoveRefereeAssignmentCommand(id));
  }
}
