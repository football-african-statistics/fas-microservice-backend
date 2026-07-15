import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetRefereesQuery } from '../../application/queries/referee/get-referees.query';
import { GetRefereeByIdQuery } from '../../application/queries/referee/get-referee-by-id.query';
import { CreateRefereeCommand } from '../../application/commands/referee/create-referee.command';
import { UpdateRefereeCommand } from '../../application/commands/referee/update-referee.command';
import { DeleteRefereeCommand } from '../../application/commands/referee/delete-referee.command';
import { CreateRefereeInput } from './inputs/create-referee.input';
import { UpdateRefereeInput } from './inputs/update-referee.input';
import { RefereeType } from './types/referee.type';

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
    description: 'List all referees (paginated)',
  })
  async getReferees(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetRefereesQuery(page, limit));
  }

  @Query(() => RefereeType, {
    name: 'referee',
    nullable: true,
    description: 'Get a single referee by ID',
  })
  async getReferee(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetRefereeByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => RefereeType, {
    name: 'refereeCreate',
    description: 'Create a new referee. Requires SUPER_ADMIN.',
  })
  async refereeCreate(@Args('input') input: CreateRefereeInput) {
    return this.commandBus.execute(new CreateRefereeCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => RefereeType, {
    name: 'refereeUpdate',
    description: 'Update a referee. Requires SUPER_ADMIN.',
  })
  async refereeUpdate(@Args('input') input: UpdateRefereeInput) {
    return this.commandBus.execute(
      new UpdateRefereeCommand(
        input.id,
        input.federationId,
        input.firstName,
        input.lastName,
        input.dateOfBirth,
        input.badgeType,
        input.isActive,
        input.nationality,
        input.city,
        input.isFifaBadge,
        input.refereeDivision,
      ),
    );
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
