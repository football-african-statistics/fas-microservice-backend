import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetMatchEventsQuery } from '@application/queries/match-event/get-match-events.query';
import { GetMatchEventByIdQuery } from '@application/queries/match-event/get-match-event-by-id.query';
import { CreateMatchEventCommand } from '@application/commands/match-event/create-match-event.command';
import { UpdateMatchEventCommand } from '@application/commands/match-event/update-match-event.command';
import { DeleteMatchEventCommand } from '@application/commands/match-event/delete-match-event.command';
import { CreateMatchEventInput } from '@interfaces/graphql/inputs/create-match-event.input';
import { UpdateMatchEventInput } from '@interfaces/graphql/inputs/update-match-event.input';
import { MatchEventType } from '@interfaces/graphql/types/match-event.type';

@ObjectType()
class MatchEventsResponse extends Paginated(MatchEventType) {}

@Resolver(() => MatchEventType)
export class MatchEventResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => MatchEventsResponse, {
    name: 'matchEvents',
    description: 'List all match events',
  })
  async getMatchEvents(
    @Args() pagination: PaginationArgs,
    @Args('matchId', { type: () => ID, nullable: true }) matchId?: string,
  ) {
    return this.queryBus.execute(Object.assign(new GetMatchEventsQuery(), pagination, { matchId }));
  }

  @Query(() => MatchEventType, {
    name: 'matchEvent',
    nullable: true,
    description: 'Get a single match event by ID',
  })
  async getMatchEvent(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetMatchEventByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchEventType, {
    name: 'matchEventCreate',
    description: 'Create a new match event. Requires SUPER_ADMIN.',
  })
  async matchEventCreate(@Args('input') input: CreateMatchEventInput) {
    return this.commandBus.execute(new CreateMatchEventCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchEventType, {
    name: 'matchEventUpdate',
    description: 'Update a match event (e.g. correct a mis-logged goal). Requires SUPER_ADMIN.',
  })
  async matchEventUpdate(@Args('input') input: UpdateMatchEventInput) {
    return this.commandBus.execute(new UpdateMatchEventCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'matchEventDelete',
    description: 'Delete a match event. Requires SUPER_ADMIN.',
  })
  async matchEventDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteMatchEventCommand(id));
  }
}
