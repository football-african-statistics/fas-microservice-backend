import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { CreateRefereeEvaluationCommand } from '@application/commands/referee-evaluation/create-referee-evaluation.command';
import { UpdateRefereeEvaluationCommand } from '@application/commands/referee-evaluation/update-referee-evaluation.command';
import { DeleteRefereeEvaluationCommand } from '@application/commands/referee-evaluation/delete-referee-evaluation.command';
import { GetRefereeEvaluationsQuery } from '@application/queries/referee-evaluation/get-referee-evaluations.query';
import { GetRefereeEvaluationSummaryQuery } from '@application/queries/referee-evaluation/get-referee-evaluation-summary.query';
import { CreateRefereeEvaluationInput } from '@interfaces/graphql/inputs/create-referee-evaluation.input';
import { UpdateRefereeEvaluationInput } from '@interfaces/graphql/inputs/update-referee-evaluation.input';
import {
  RefereeEvaluationType,
  RefereeEvaluationSummaryType,
} from '@interfaces/graphql/types/referee-evaluation.type';

/**
 * Referee performance evaluations are CONFIDENTIAL (technical committee only),
 * so every operation — reads included — is guarded to SUPER_ADMIN.
 */
@Resolver(() => RefereeEvaluationType)
export class RefereeEvaluationResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Query(() => [RefereeEvaluationType], {
    name: 'refereeEvaluations',
    description: 'Evaluation history for a referee (CONFIDENTIAL). Requires SUPER_ADMIN.',
  })
  async getRefereeEvaluations(@Args('refereeId', { type: () => ID }) refereeId: string) {
    return this.queryBus.execute(new GetRefereeEvaluationsQuery(refereeId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Query(() => RefereeEvaluationSummaryType, {
    name: 'refereeEvaluationSummary',
    description:
      "A referee's accumulated evaluation averages (CONFIDENTIAL). Requires SUPER_ADMIN.",
  })
  async getRefereeEvaluationSummary(@Args('refereeId', { type: () => ID }) refereeId: string) {
    return this.queryBus.execute(new GetRefereeEvaluationSummaryQuery(refereeId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => RefereeEvaluationType, {
    name: 'refereeEvaluationCreate',
    description: 'Register a post-match referee evaluation (CONFIDENTIAL). Requires SUPER_ADMIN.',
  })
  async refereeEvaluationCreate(@Args('input') input: CreateRefereeEvaluationInput) {
    return this.commandBus.execute(new CreateRefereeEvaluationCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => RefereeEvaluationType, {
    name: 'refereeEvaluationUpdate',
    description:
      'Update a referee evaluation; recomputes the overall score (CONFIDENTIAL). Requires SUPER_ADMIN.',
  })
  async refereeEvaluationUpdate(@Args('input') input: UpdateRefereeEvaluationInput) {
    return this.commandBus.execute(new UpdateRefereeEvaluationCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'refereeEvaluationDelete',
    description: 'Delete a referee evaluation (CONFIDENTIAL). Requires SUPER_ADMIN.',
  })
  async refereeEvaluationDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteRefereeEvaluationCommand(id));
  }
}
