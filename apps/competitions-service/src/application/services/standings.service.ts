import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Inject, Optional } from '@nestjs/common';
import { Repository } from 'typeorm';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { StandingOrmEntity } from '@infrastructure/persistence/postgres/entities/standing.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { StandingsNotifier, STANDINGS_NOTIFIER } from '@domain/ports/standings-notifier.interface';
import { StandingsCacheService } from '@infrastructure/cache/standings-cache.service';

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
    @Optional()
    private readonly standingsCache?: StandingsCacheService,
  ) {}

  /**
   * Recalculate standings for a stage based on all finished matches.
   */
  async recalculate(stageId: string): Promise<void> {
    // Get all finished matches in this stage
    const fixtures = await this.fixtureRepo.find({ where: { stageId } });
    const fixtureIds = fixtures.map((f) => f.id);

    const matches = fixtureIds.length
      ? await this.matchRepo.find({
          where: fixtureIds.map((id) => ({ fixtureId: id, status: 'FINISHED' })),
        })
      : [];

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

    // Persist the new read model. A team that no longer appears in FINISHED
    // matches (score removed or match reopened) must not keep stale rows.
    const existing = await this.standingRepo.find({ where: { stageId } });
    const byTeam = new Map(existing.map((standing) => [standing.teamId, standing]));

    for (const standing of existing) {
      if (!stats.has(standing.teamId)) {
        await this.standingRepo.remove(standing);
      }
    }

    for (const [teamId, s] of stats) {
      const points = s.won * 3 + s.drawn;
      const goalDifference = s.goalsFor - s.goalsAgainst;
      const standing = byTeam.get(teamId) ?? this.standingRepo.create({ stageId, teamId });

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

    // Update positions (ordered by points, GD, GF). Persist every position
    // before the realtime notification so subscribers never read a partial
    // ordering through the read model.
    const allStandings = await this.standingRepo.find({
      where: { stageId },
      order: { points: 'DESC', goalDifference: 'DESC', goalsFor: 'DESC' },
    });

    for (let i = 0; i < allStandings.length; i++) {
      allStandings[i].position = i + 1;
      await this.standingRepo.save(allStandings[i]);
    }

    this.logger.log(`Standings recalculated for stage ${stageId}: ${allStandings.length} teams`);

    // Invalidate first, then notify. The event means "the read model is ready";
    // clients re-query after receiving it (they never trust the event payload
    // as the full table). A Redis/pubsub outage must not undo the DB write.
    await this.standingsCache?.invalidate(stageId);

    const stage = await this.stageRepo.findOne({ where: { id: stageId } });
    try {
      await this.standingsNotifier?.notifyStandingsUpdated({
        stageId,
        competitionId: stage?.competitionId,
      });
    } catch (error: any) {
      this.logger.warn(
        `Standings persisted but realtime notification failed for ${stageId}: ${error?.message ?? error}`,
      );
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
