import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { MatchRefereeAssignmentOrmEntity } from '@infrastructure/persistence/postgres/entities/match-referee-assignment.orm-entity';
import { RefereeMatchHistoryType } from '@interfaces/graphql/types/referee-match-history.type';
import { GetRefereeMatchHistoryQuery } from '../get-referee-match-history.query';

/**
 * History of matches officiated by a referee: every assignment for the referee,
 * joined with its match, most recent kick-off first.
 */
@QueryHandler(GetRefereeMatchHistoryQuery)
export class GetRefereeMatchHistoryHandler implements IQueryHandler<GetRefereeMatchHistoryQuery> {
  constructor(
    @InjectRepository(MatchRefereeAssignmentOrmEntity)
    private readonly repo: Repository<MatchRefereeAssignmentOrmEntity>,
  ) {}

  async execute(query: GetRefereeMatchHistoryQuery): Promise<RefereeMatchHistoryType[]> {
    const assignments = await this.repo.find({
      where: { refereeId: query.refereeId },
      relations: { match: true },
    });

    return assignments
      .filter((a) => a.match)
      .map((a) => ({
        matchId: a.matchId,
        role: a.role,
        homeTeamId: a.match.homeTeamId,
        awayTeamId: a.match.awayTeamId,
        kickOff: a.match.kickOff,
        status: a.match.status,
        homeScore: a.match.homeScore,
        awayScore: a.match.awayScore,
      }))
      .sort((x, y) => {
        const tx = x.kickOff ? x.kickOff.getTime() : 0;
        const ty = y.kickOff ? y.kickOff.getTime() : 0;
        return ty - tx;
      });
  }
}
