import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { MatchRefereeAssignmentOrmEntity } from '@infrastructure/persistence/postgres/entities/match-referee-assignment.orm-entity';
import { GetMatchRefereeCrewQuery } from '../get-match-referee-crew.query';

/** All referee assignments for a match, ordered by role. */
@QueryHandler(GetMatchRefereeCrewQuery)
export class GetMatchRefereeCrewHandler implements IQueryHandler<GetMatchRefereeCrewQuery> {
  constructor(
    @InjectRepository(MatchRefereeAssignmentOrmEntity)
    private readonly repo: Repository<MatchRefereeAssignmentOrmEntity>,
  ) {}

  async execute(query: GetMatchRefereeCrewQuery) {
    return this.repo.find({
      where: { matchId: query.matchId },
      order: { role: 'ASC' },
    });
  }
}
