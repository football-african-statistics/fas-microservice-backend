import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';

import { GetPlayersQuery } from '../../application/queries/player/get-players.query';
import { GetPlayerByIdQuery } from '../../application/queries/player/get-player-by-id.query';
import { CreatePlayerCommand } from '../../application/commands/player/create-player.command';
import { UpdatePlayerCommand } from '../../application/commands/player/update-player.command';
import { DeletePlayerCommand } from '../../application/commands/player/delete-player.command';
import { CreatePlayerInput } from './inputs/create-player.input';
import { UpdatePlayerInput } from './inputs/update-player.input';
import { PlayerType } from './types/player.type';

@ObjectType()
class PlayersResponse extends Paginated(PlayerType) {}

@Resolver(() => PlayerType)
export class PlayerResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => PlayersResponse, {
    name: 'players',
    description: 'List all players (paginated)',
  })
  async getPlayers(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetPlayersQuery(page, limit));
  }

  @Query(() => PlayerType, {
    name: 'player',
    nullable: true,
    description: 'Get a single player by ID',
  })
  async getPlayer(@Args('id', { type: () => ID }) id: string) {
    return this.queryBus.execute(new GetPlayerByIdQuery(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => PlayerType, {
    name: 'playerCreate',
    description: 'Create a new player. Requires SUPER_ADMIN.',
  })
  async playerCreate(@Args('input') input: CreatePlayerInput) {
    return this.commandBus.execute(new CreatePlayerCommand({ ...input }));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => PlayerType, {
    name: 'playerUpdate',
    description: 'Update a player. Requires SUPER_ADMIN.',
  })
  async playerUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdatePlayerInput,
  ) {
    return this.commandBus.execute(
      new UpdatePlayerCommand(
        id,
        input.firstName,
        input.lastName,
        input.dateOfBirth,
        input.nationality,
        input.position,
        input.teamId,
        input.shirtNumber,
        input.heightCm,
        input.weightKg,
        input.preferredFoot,
        input.isActive,
        input.dataTier,
      ),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'CLUB_ADMIN')
  @Mutation(() => Boolean, {
    name: 'playerDelete',
    description: 'Delete a player. Requires SUPER_ADMIN.',
  })
  async playerDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeletePlayerCommand(id));
  }
}
