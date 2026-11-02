import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Inject, Optional } from '@nestjs/common';
import { Repository } from 'typeorm';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { StandingOrmEntity } from '@infrastructure/persistence/postgres/entities/standing.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { StandingsNotifier, STANDINGS_NOTIFIER } from '@domain/ports/standings-notifier.interface';

@Injectable()
export class StandingsService {
  private readonly logger = new Logger(StandingsService.name);

  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(StandingOrmEntity)
    private readonly standingRepo: Repository<StandingOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
    @Optional()
    @Inject(STANDINGS_NOTIFIER)
    private readonly standingsNotifier?: StandingsNotifier,
  ) {}

  /**
   * Recalculate standings for a stage based on all finished matches.
   */
  async recalculate(stageId: string): Promise<void> {
    // Get all finished matches in this stage
    const fixtures = await this.fixtureRepo.find({ where: { stageId } });
    const fixtureIds = fixtures.map((f) => f.id);

    if (fixtureIds.length === 0) return;

    const matches = await this.matchRepo.find({
      where: fixtureIds.map((id) => ({ fixtureId: id, status: 'FINISHED' })),
    });

    // Build standings map: teamId → stats
    const stats = new Map<
      string,
      {
        played: number;
        won: number;
        drawn: number;
        lost: number;
        goalsFor: number;
        goalsAgainst: number;
      }
    >();

    const ensureTeam = (teamId: string) => {
      if (!stats.has(teamId)) {
        stats.set(teamId, { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 });
      }
    };

    for (const match of matches) {
      if (match.homeScore == null || match.awayScore == null) continue;

      ensureTeam(match.homeTeamId);
      ensureTeam(match.awayTeamId);

      const home = stats.get(match.homeTeamId)!;
      const away = stats.get(match.awayTeamId)!;

      home.played++;
      away.played++;
      home.goalsFor += match.homeScore;
      home.goalsAgainst += match.awayScore;
      away.goalsFor += match.awayScore;
      away.goalsAgainst += match.homeScore;

      if (match.homeScore > match.awayScore) {
        home.won++;
        away.lost++;
      } else if (match.homeScore < match.awayScore) {
        away.won++;
        home.lost++;
      } else {
        home.drawn++;
        away.drawn++;
      }
    }

    // Upsert standings
    for (const [teamId, s] of stats) {
      const points = s.won * 3 + s.drawn;
      const goalDifference = s.goalsFor - s.goalsAgainst;

      let standing = await this.standingRepo.findOne({ where: { stageId, teamId } });
      if (!standing) {
        standing = this.standingRepo.create({ stageId, teamId });
      }

      standing.played = s.played;
      standing.won = s.won;
      standing.drawn = s.drawn;
      standing.lost = s.lost;
      standing.goalsFor = s.goalsFor;
      standing.goalsAgainst = s.goalsAgainst;
      standing.goalDifference = goalDifference;
      standing.points = points;

      await this.standingRepo.save(standing);
    }

    // Update positions (ordered by points, GD, GF)
    const allStandings = await this.standingRepo.find({
      where: { stageId },
      order: { points: 'DESC', goalDifference: 'DESC', goalsFor: 'DESC' },
    });

    for (let i = 0; i < allStandings.length; i++) {
      allStandings[i].position = i + 1;
      await this.standingRepo.save(allStandings[i]);
    }

    this.logger.log(`Standings recalculated for stage ${stageId}: ${allStandings.length} teams`);

    // Notify clients in real time that this stage's standings changed.
    if (this.standingsNotifier) {
      const stage = await this.stageRepo.findOne({ where: { id: stageId } });
      await this.standingsNotifier.notifyStandingsUpdated({
        stageId,
        competitionId: stage?.competitionId,
      });
    }
  }

  /**
   * Recálculo bajo demanda de TODA una competición: recorre sus stages y
   * recalcula cada una (FP-55). Pensado para corregir inconsistencias tras una
   * importación masiva por OCR/Excel, donde los matches se crean ya FINISHED
   * sin pasar por la transición que recalcula automáticamente. Cada stage emite
   * su notificación realtime al terminar. Devuelve el nº de stages procesadas.
   */
  async recalculateCompetition(competitionId: string): Promise<number> {
    const stages = await this.stageRepo.find({ where: { competitionId } });
    for (const stage of stages) {
      await this.recalculate(stage.id);
    }
    this.logger.log(
      `Competition ${competitionId} standings recalculated across ${stages.length} stage(s)`,
    );
    return stages.length;
  }
}
