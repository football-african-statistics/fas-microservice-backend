import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CommandBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';

import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { MatchLineupType } from '@interfaces/graphql/types/match-lineup.type';
import { CreateMatchLineupCommand } from '@application/commands/match-lineup/create-match-lineup.command';
import { UpdateMatchLineupCommand } from '@application/commands/match-lineup/update-match-lineup.command';
import { DeleteMatchLineupCommand } from '@application/commands/match-lineup/delete-match-lineup.command';
import { CreateMatchLineupInput } from '@interfaces/graphql/inputs/create-match-lineup.input';
import { UpdateMatchLineupInput } from '@interfaces/graphql/inputs/update-match-lineup.input';

@Resolver(() => MatchLineupType)
export class MatchLineupResolver {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly repo: Repository<MatchLineupOrmEntity>,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => [MatchLineupType], {
    name: 'matchLineups',
    description: "List a match's lineup (starters + substitutes for both teams)",
  })
  async getMatchLineups(
    @Args('matchId', { type: () => ID }) matchId: string,
  ): Promise<MatchLineupOrmEntity[]> {
    return this.repo.find({
      where: { matchId },
      order: { role: 'ASC', shirtNumber: 'ASC' },
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchLineupType, {
    name: 'matchLineupCreate',
    description: 'Add a player to a match lineup. Requires SUPER_ADMIN.',
  })
  async matchLineupCreate(@Args('input') input: CreateMatchLineupInput) {
    return this.commandBus.execute(new CreateMatchLineupCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => MatchLineupType, {
    name: 'matchLineupUpdate',
    description:
      'Update a match lineup entry (role, shirt number, captain, ...). Requires SUPER_ADMIN.',
  })
  async matchLineupUpdate(@Args('input') input: UpdateMatchLineupInput) {
    return this.commandBus.execute(new UpdateMatchLineupCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'matchLineupDelete',
    description: 'Remove a player from a match lineup. Requires SUPER_ADMIN.',
  })
  async matchLineupDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteMatchLineupCommand(id));
  }
}
