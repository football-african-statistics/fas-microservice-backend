import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';

/** Duración reglamentaria asumida para derivar minutos (sin tiempo añadido). */
const FULL_MATCH_MINUTES = 90;

interface DerivedStat {
  playerId: string;
  teamId: string;
  minutesPlayed: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
}

/**
 * Deriva las estadísticas individuales por partido (player_match_statistic) a
 * partir de los hechos que SÍ existen en un acta: match_events (goles, tarjetas,
 * sustituciones) y match_lineups (quién fue titular/suplente).
 *
 * Qué se deriva de forma fiable: goals, assists, yellowCards, redCards y una
 * aproximación de minutesPlayed (titular = 90', ajustado por sustituciones).
 *
 * Qué NO se deriva (no existe en un acta): shots, passes, fouls, distance. Esos
 * campos se preservan si un admin ya los cargó a mano (upsert selectivo): la
 * derivación solo sobrescribe las columnas que calcula, nunca las demás.
 *
 * Idempotente: re-derivar un match actualiza las filas existentes (constraint
 * única matchId+playerId), no duplica.
 */
@Injectable()
export class PlayerStatsDerivationService {
  private readonly logger = new Logger(PlayerStatsDerivationService.name);

  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly eventRepo: Repository<MatchEventOrmEntity>,
    @InjectRepository(MatchLineupOrmEntity)
    private readonly lineupRepo: Repository<MatchLineupOrmEntity>,
    @InjectRepository(PlayerMatchStatisticOrmEntity)
    private readonly statRepo: Repository<PlayerMatchStatisticOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
  ) {}

  /**
   * Re-deriva las stats individuales de TODOS los matches de una competición
   * (stages → fixtures → matches). Usado por el recálculo bajo demanda (FP-55).
   * Devuelve el nº de matches procesados.
   */
  async deriveForCompetition(competitionId: string): Promise<number> {
    const stages = await this.stageRepo.find({ where: { competitionId } });
    const stageIds = stages.map((s) => s.id);
    if (stageIds.length === 0) return 0;

    const fixtures = await this.fixtureRepo.find({
      where: stageIds.map((stageId) => ({ stageId })),
      select: ['id'],
    });
    const fixtureIds = fixtures.map((f) => f.id);
    if (fixtureIds.length === 0) return 0;

    const matches = await this.matchRepo.find({
      where: fixtureIds.map((fixtureId) => ({ fixtureId })),
      select: ['id'],
    });

    for (const m of matches) {
      await this.deriveForMatch(m.id);
    }
    this.logger.log(
      `Derived player stats for ${matches.length} match(es) of competition ${competitionId}`,
    );
    return matches.length;
  }

  /**
   * Recalcula y persiste las stats individuales de todos los jugadores de un
   * match a partir de sus eventos y alineación. Devuelve el nº de filas escritas.
   */
  async deriveForMatch(matchId: string): Promise<number> {
    const [events, lineups] = await Promise.all([
      this.eventRepo.find({ where: { matchId } }),
      this.lineupRepo.find({ where: { matchId } }),
    ]);

    if (events.length === 0 && lineups.length === 0) return 0;

    // Mapa playerId → stat acumulada. Se siembra con la alineación (para fijar
    // teamId y minutos), y luego se suman los eventos.
    const byPlayer = new Map<string, DerivedStat>();

    const ensure = (playerId?: string, teamId?: string): DerivedStat | undefined => {
      if (!playerId) return undefined;
      let s = byPlayer.get(playerId);
      if (!s) {
        s = {
          playerId,
          teamId: teamId ?? '',
          minutesPlayed: 0,
          goals: 0,
          assists: 0,
          yellowCards: 0,
          redCards: 0,
        };
        byPlayer.set(playerId, s);
      }
      if (!s.teamId && teamId) s.teamId = teamId;
      return s;
    };

    // 1. Minutos a partir de la alineación. Titular = 90' por defecto; se ajusta
    //    con las sustituciones más abajo. Suplente = 0 hasta que entre.
    for (const l of lineups) {
      if (!l.playerId) continue; // sin UUID resuelto no se materializa stat
      const s = ensure(l.playerId, l.teamId)!;
      s.minutesPlayed = l.role === 'STARTER' ? FULL_MATCH_MINUTES : 0;
    }

    // 2. Eventos: goles, asistencias, tarjetas y ajuste de minutos por cambios.
    for (const e of events) {
      const minute = Math.min(Math.max(e.minute ?? 0, 0), FULL_MATCH_MINUTES);
      switch (e.eventType) {
        case 'GOAL':
        case 'PENALTY': {
          const scorer = ensure(e.playerId, e.teamId);
          if (scorer) scorer.goals += 1;
          const assist = ensure(e.secondaryPlayerId, e.teamId);
          if (assist) assist.assists += 1;
          break;
        }
        case 'YELLOW_CARD': {
          const s = ensure(e.playerId, e.teamId);
          if (s) s.yellowCards += 1;
          break;
        }
        case 'RED_CARD': {
          const s = ensure(e.playerId, e.teamId);
          if (s) s.redCards += 1;
          break;
        }
        case 'SUBSTITUTION': {
          // playerId = sale; secondaryPlayerId = entra.
          const out = ensure(e.playerId, e.teamId);
          if (out) out.minutesPlayed = minute;
          const inPlayer = ensure(e.secondaryPlayerId, e.teamId);
          if (inPlayer) inPlayer.minutesPlayed = FULL_MATCH_MINUTES - minute;
          break;
        }
        default:
          break; // OWN_GOAL u otros no acreditan stat al jugador
      }
    }

    // 3. Upsert selectivo: solo las columnas derivadas, preservando las que el
    //    admin pudiera haber cargado (shots, passes, fouls, distance, dataTier).
    let written = 0;
    for (const s of byPlayer.values()) {
      if (!s.teamId) continue; // sin equipo no podemos cumplir la FK lógica
      const existing = await this.statRepo.findOne({
        where: { matchId, playerId: s.playerId },
      });
      const row = existing ?? this.statRepo.create({ matchId, playerId: s.playerId });
      row.teamId = s.teamId;
      row.minutesPlayed = s.minutesPlayed;
      row.goals = s.goals;
      row.assists = s.assists;
      row.yellowCards = s.yellowCards;
      row.redCards = s.redCards;
      await this.statRepo.save(row);
      written++;
    }

    this.logger.log(`Derived player_match_statistic for match ${matchId}: ${written} player(s)`);
    return written;
  }
}
