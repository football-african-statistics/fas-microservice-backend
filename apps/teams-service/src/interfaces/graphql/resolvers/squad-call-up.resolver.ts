import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { SquadCallUpType } from '@interfaces/graphql/types/squad-call-up.type';
import { CreateSquadCallUpInput } from '@interfaces/graphql/inputs/create-squad-call-up.input';
import { AddCallUpPlayerInput } from '@interfaces/graphql/inputs/add-call-up-player.input';
import { CreateSquadCallUpCommand } from '@application/commands/squad-call-up/create-squad-call-up.command';
import { AddCallUpPlayerCommand } from '@application/commands/squad-call-up/add-call-up-player.command';
import { RemoveCallUpPlayerCommand } from '@application/commands/squad-call-up/remove-call-up-player.command';
import { PublishSquadCallUpCommand } from '@application/commands/squad-call-up/publish-squad-call-up.command';
import { GetSquadCallUpsQuery } from '@application/queries/squad-call-up/get-squad-call-ups.query';
import { GetSquadCallUpByIdQuery } from '@application/queries/squad-call-up/get-squad-call-up-by-id.query';

/**
 * National-team call-ups (convocatorias). Reads are public by default but can be
 * scoped to published-only; all writes require SUPER_ADMIN or CLUB_ADMIN.
 * Publishing is the explicit step the web team asked for (nationalTeamSquad
 * stays as the derived, caps-based view).
 */
@Resolver(() => SquadCallUpType)
export class SquadCallUpResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Query(() => [SquadCallUpType], {
    name: 'squadCallUps',
    description: "A national team's call-ups. Pass publishedOnly=true for the public view.",
  })
  async getSquadCallUps(
    @Args('teamId', { type: () => ID }) teamId: string,
    @Args('publishedOnly', { nullable: true, defaultValue: false }) publishedOnly: boolean,
  ) {
    return this.queryBus.execute(new GetSquadCallUpsQuery(teamId, publishedOnly));
  }

  @Query(() => SquadCallUpType, {
    name: 'squadCallUp',
    nullable: true,
    description: 'Get a single call-up by ID (with its players).',
  })
  async getSquadCallUp(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetSquadCallUpByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => SquadCallUpType, {
    name: 'squadCallUpCreate',
    description: 'Create a DRAFT national-team call-up. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async squadCallUpCreate(@Args('input') input: CreateSquadCallUpInput) {
    return this.commandBus.execute(new CreateSquadCallUpCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => SquadCallUpType, {
    name: 'squadCallUpAddPlayer',
    description: 'Add a player to a DRAFT call-up. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async squadCallUpAddPlayer(@Args('input') input: AddCallUpPlayerInput) {
    return this.commandBus.execute(new AddCallUpPlayerCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'squadCallUpRemovePlayer',
    description: 'Remove a player from a DRAFT call-up. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async squadCallUpRemovePlayer(
    @Args('callUpPlayerId', { type: () => ID }) callUpPlayerId: string,
  ): Promise<boolean> {
    return this.commandBus.execute(new RemoveCallUpPlayerCommand(callUpPlayerId));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => SquadCallUpType, {
    name: 'squadCallUpPublish',
    description: 'Publish a call-up (DRAFT → PUBLISHED). Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async squadCallUpPublish(@Args('id', { type: () => ID }) id: string) {
    return this.commandBus.execute(new PublishSquadCallUpCommand(id));
  }
}
