import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { GetTeamFormQuery } from '../get-team-form.query';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

interface FormResult {
  matchId: string;
  kickOff?: Date;
  opponentTeamId: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  outcome: string;
}

/**
 * Builds a team's recent form within a stage: the last N FINISHED matches
 * (most recent first) with per-match outcome (W/D/L) and a compact form string.
 */
@QueryHandler(GetTeamFormQuery)
export class GetTeamFormHandler implements IQueryHandler<GetTeamFormQuery> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
  ) {}

  async execute(query: GetTeamFormQuery) {
    const { stageId, teamId, last } = query;

    const fixtures = await this.fixtureRepo.find({ where: { stageId }, select: ['id'] });
    const fixtureIds = fixtures.map((f) => f.id);
    if (fixtureIds.length === 0) {
      return { teamId, form: '', results: [] };
    }

    // Finished matches in this stage where the team played, most recent first.
    const matches = await this.matchRepo.find({
      where: [
        { fixtureId: In(fixtureIds), status: 'FINISHED', homeTeamId: teamId },
        { fixtureId: In(fixtureIds), status: 'FINISHED', awayTeamId: teamId },
      ],
      order: { kickOff: 'DESC' },
      take: last,
    });

    const results: FormResult[] = matches.map((m) => {
      const isHome = m.homeTeamId === teamId;
      const goalsFor = (isHome ? m.homeScore : m.awayScore) ?? 0;
      const goalsAgainst = (isHome ? m.awayScore : m.homeScore) ?? 0;
      const outcome = goalsFor > goalsAgainst ? 'W' : goalsFor < goalsAgainst ? 'L' : 'D';
      return {
        matchId: m.id,
        kickOff: m.kickOff,
        opponentTeamId: isHome ? m.awayTeamId : m.homeTeamId,
        isHome,
        goalsFor,
        goalsAgainst,
        outcome,
      };
    });

    return {
      teamId,
      form: results.map((r) => r.outcome).join(''),
      results,
    };
  }
}
