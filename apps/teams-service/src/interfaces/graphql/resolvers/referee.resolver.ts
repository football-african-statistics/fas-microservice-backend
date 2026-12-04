import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, CurrentUser } from '@fas/shared';

import { RefereesArgs } from '@interfaces/graphql/args/referees.args';
import { GetRefereesQuery } from '@application/queries/referee/get-referees.query';
import { GetRefereeByIdQuery } from '@application/queries/referee/get-referee-by-id.query';
import { GetMyRefereeQuery } from '@application/queries/referee/get-my-referee.query';
import { CreateRefereeCommand } from '@application/commands/referee/create-referee.command';
import { UpdateRefereeCommand } from '@application/commands/referee/update-referee.command';
import { DeleteRefereeCommand } from '@application/commands/referee/delete-referee.command';
import { LinkRefereeUserCommand } from '@application/commands/referee/link-referee-user.command';
import { CreateRefereeInput } from '@interfaces/graphql/inputs/create-referee.input';
import { UpdateRefereeInput } from '@interfaces/graphql/inputs/update-referee.input';
import { RefereeType } from '@interfaces/graphql/types/referee.type';

@ObjectType()
class RefereesResponse extends Paginated(RefereeType) {}

@Resolver(() => RefereeType)
export class RefereeResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => RefereesResponse, {
    name: 'referees',
    description: 'List all referees ',
  })
  async getReferees(@Args() args: RefereesArgs) {
    return this.queryBus.execute(Object.assign(new GetRefereesQuery(), args));
  }

  @Query(() => RefereeType, {
    name: 'referee',
    nullable: true,
    description: 'Get a single referee by ID',
  })
  async getReferee(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetRefereeByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => RefereeType, {
    name: 'myReferee',
    nullable: true,
    description: 'Get the referee profile linked to the authenticated account (null if none).',
  })
  async getMyReferee(@CurrentUser() user: { sub: string }) {
    return this.queryBus.execute(new GetMyRefereeQuery(user.sub));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => RefereeType, {
    name: 'refereeLinkUser',
    description:
      'Link (or unlink, when userId is null) a referee profile to a user account (Cognito sub). Requires SUPER_ADMIN.',
  })
  async refereeLinkUser(
    @Args('refereeId', { type: () => ID }) refereeId: string,
    @Args('userId', { type: () => String, nullable: true }) userId?: string,
  ) {
    return this.commandBus.execute(new LinkRefereeUserCommand(refereeId, userId ?? null));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => RefereeType, {
    name: 'refereeCreate',
    description: 'Create a new referee. Requires SUPER_ADMIN.',
  })
  async refereeCreate(@Args('input') input: CreateRefereeInput) {
    return this.commandBus.execute(new CreateRefereeCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => RefereeType, {
    name: 'refereeUpdate',
    description: 'Update a referee. Requires SUPER_ADMIN.',
  })
  async refereeUpdate(@Args('input') input: UpdateRefereeInput) {
    return this.commandBus.execute(new UpdateRefereeCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'refereeDelete',
    description: 'Delete a referee. Requires SUPER_ADMIN.',
  })
  async refereeDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteRefereeCommand(id));
  }
}
