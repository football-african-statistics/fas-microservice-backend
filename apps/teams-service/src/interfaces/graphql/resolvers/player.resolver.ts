import {
  Resolver,
  Query,
  Args,
  Mutation,
  ID,
  ObjectType,
  ResolveField,
  ResolveReference,
  Parent,
} from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, MediaService, CurrentUser } from '@fas/shared';

import { PlayersArgs } from '@interfaces/graphql/args/players.args';
import { GetPlayersQuery } from '@application/queries/player/get-players.query';
import { GetPlayerByIdQuery } from '@application/queries/player/get-player-by-id.query';
import { GetMyPlayerQuery } from '@application/queries/player/get-my-player.query';
import { CreatePlayerCommand } from '@application/commands/player/create-player.command';
import { UpdatePlayerCommand } from '@application/commands/player/update-player.command';
import { DeletePlayerCommand } from '@application/commands/player/delete-player.command';
import { LinkPlayerUserCommand } from '@application/commands/player/link-player-user.command';
import { CreatePlayerInput } from '@interfaces/graphql/inputs/create-player.input';
import { UpdatePlayerInput } from '@interfaces/graphql/inputs/update-player.input';
import { PlayerType } from '@interfaces/graphql/types/player.type';

@ObjectType()
class PlayersResponse extends Paginated(PlayerType) {}

@Resolver(() => PlayerType)
export class PlayerResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
    private readonly mediaService: MediaService,
  ) {}

  /**
   * Signs the stored imageKey into a short-lived URL per query. The bucket is
   * private, so a persisted URL would 403 — signed URLs are generated on the fly.
   */
  @ResolveField(() => String, { nullable: true })
  async imageUrl(@Parent() player: PlayerType): Promise<string | null> {
    if (!player.imageKey) return null;
    return this.mediaService.getReadUrl(player.imageKey, 3600).catch(() => null);
  }

  /**
   * Federation entity resolver: lets other subgraphs (e.g. competitions) return
   * a `{ __typename: 'PlayerType', id }` reference and have the gateway hydrate
   * the full player here. Returns null if the id is unknown.
   */
  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return this.queryBus.execute(new GetPlayerByIdQuery(reference.id));
  }

  @Query(() => PlayersResponse, {
    name: 'players',
    description: 'List all players ',
  })
  async getPlayers(@Args() args: PlayersArgs) {
    return this.queryBus.execute(Object.assign(new GetPlayersQuery(), args));
  }

  @Query(() => PlayerType, {
    name: 'player',
    nullable: true,
    description: 'Get a single player by ID',
  })
  async getPlayer(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetPlayerByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => PlayerType, {
    name: 'myPlayer',
    nullable: true,
    description: 'Get the player profile linked to the authenticated account (null if none).',
  })
  async getMyPlayer(@CurrentUser() user: { sub: string }) {
    return this.queryBus.execute(new GetMyPlayerQuery(user.sub));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => PlayerType, {
    name: 'playerLinkUser',
    description:
      'Link (or unlink, when userId is null) a player profile to a user account (Cognito sub). Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async playerLinkUser(
    @Args('playerId', { type: () => ID }) playerId: string,
    @Args('userId', { type: () => String, nullable: true }) userId?: string,
  ) {
    return this.commandBus.execute(new LinkPlayerUserCommand(playerId, userId ?? null));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => PlayerType, {
    name: 'playerCreate',
    description: 'Create a new player. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async playerCreate(@Args('input') input: CreatePlayerInput) {
    return this.commandBus.execute(new CreatePlayerCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => PlayerType, {
    name: 'playerUpdate',
    description: 'Update a player. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async playerUpdate(@Args('input') input: UpdatePlayerInput) {
    return this.commandBus.execute(new UpdatePlayerCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'playerDelete',
    description: 'Delete a player. Requires SUPER_ADMIN or CLUB_ADMIN.',
  })
  async playerDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeletePlayerCommand(id));
  }
}
