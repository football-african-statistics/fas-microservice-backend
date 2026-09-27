import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { MatchLineupType } from '@interfaces/graphql/types/match-lineup.type';

@Resolver(() => MatchLineupType)
export class MatchLineupResolver {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly repo: Repository<MatchLineupOrmEntity>,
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
}
