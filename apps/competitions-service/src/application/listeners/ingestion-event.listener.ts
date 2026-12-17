import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService, EVENTS, IngestionApprovedPayload, DomainEvent } from '@fas/shared';
import { CreateMatchCommand } from '@application/commands/match/create-match.command';
import { CreateMatchEventCommand } from '@application/commands/match-event/create-match-event.command';
import { AssignRefereeCommand } from '@application/commands/referee-assignment/assign-referee.command';
import { StandingsService } from '@application/services/standings.service';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';

/**
 * Listens for approved MATCH_SHEET documents and creates the real Match
 * (+ MatchEvents + MatchLineups) in competitions-service.
 *
 * fixtureId is resolved in one of two ways:
 *   1. The frontend passes a resolved `fixtureId` in resolvedReferences, OR
 *   2. The backend find-or-creates the Season → Competition → Stage → Fixture
 *      chain from the match-sheet data (competition name, date, matchNumber).
 *
 * Expected resolvedReferences for MATCH_SHEET:
 *   - homeTeamId  (required)
 *   - awayTeamId  (required)
 *   - fixtureId   (optional — derived from the hierarchy when absent)
 *   - refereeId   (optional)
 *   - stadiumId   (optional)
 *   - playerMap   (optional JSON string: { "PLAYER NAME": "player-uuid", ... }) to link events
 *   - competitionFederationId + competitionCountryCode (optional, reviewed
 *     scope; when absent the competition stays international/unknown)
 */
@Injectable()
export class IngestionEventListener implements OnModuleInit {
  private readonly logger = new Logger(IngestionEventListener.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly commandBus: CommandBus,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(MatchLineupOrmEntity)
    private readonly lineupRepo: Repository<MatchLineupOrmEntity>,
    @InjectRepository(SeasonOrmEntity)
    private readonly seasonRepo: Repository<SeasonOrmEntity>,
    @InjectRepository(CompetitionOrmEntity)
    private readonly competitionRepo: Repository<CompetitionOrmEntity>,
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(MatchEventOrmEntity)
    private readonly matchEventRepo: Repository<MatchEventOrmEntity>,
    private readonly standingsService: StandingsService,
    private readonly playerStatsDerivation: PlayerStatsDerivationService,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(EVENTS.INGESTION_APPROVED, (event) => this.handle(event));
    this.logger.log(`Listening for ${EVENTS.INGESTION_APPROVED} events`);
  }

  /** Documento que disparo el evento: clave de idempotencia para no duplicar partidos. */
  private currentDocumentId?: string;

  private async handle(event: DomainEvent) {
    const payload = event.payload as unknown as IngestionApprovedPayload;
    const { documentType, extractedData, resolvedReferences } = payload;
    this.currentDocumentId = payload.documentId;

    // competitions-service handles match-related documents; the rest belong to
    // teams-service and are ignored here.
    try {
      if (documentType === 'MATCH_SHEET') {
        await this.createMatch(extractedData, resolvedReferences || {});
      } else if (documentType === 'REFEREE_APPOINTMENT') {
        await this.createAppointments(extractedData, resolvedReferences || {});
      }
    } catch (err: any) {
      this.logger.error(
        `Failed to process ingestion ${payload.documentId} (${documentType}): ${err.message}`,
      );
    }
  }

  /**
   * Creates fixtures + matches + referee crews from an approved referee
   * appointments sheet ("Désignation des arbitres"). Each extracted match gets:
   *   - a find-or-created Season → Competition → Stage → Fixture chain (from the
   *     competition name + match date), reusing the same helpers as MATCH_SHEET;
   *   - a SCHEDULED match (appointments are pre-match, so no score);
   *   - MAIN / ASSISTANT_1 / ASSISTANT_2 / FOURTH_OFFICIAL assignments.
   *
   * Referees come as raw names from OCR, so assignments are stored by
   * refereeName (refereeId stays null until an editor links the registry entry).
   * Teams are matched by resolvedReferences.teamMap when provided, otherwise the
   * raw name is used so the frontend can resolve it during review.
   *
   * Expected resolvedReferences for REFEREE_APPOINTMENT (all optional):
   *   - competitionId / fixtureId are NOT expected (derived per match);
   *   - teamMap (JSON string: { "TEAM NAME": "team-uuid", ... });
   *   - refereeMap (JSON string: { "REFEREE NAME": "referee-uuid", ... }).
   */
  private async createAppointments(data: Record<string, any>, references: Record<string, string>) {
    const matches = Array.isArray(data.matches) ? data.matches : [];
    if (matches.length === 0) {
      this.logger.warn('REFEREE_APPOINTMENT approved with no matches; nothing to create');
      return;
    }

    const competitionName = this.asString(data.competition);
    const teamMap = this.parsePlayerMap(references.teamMap);
    const refereeMap = this.parsePlayerMap(references.refereeMap);

    let createdMatches = 0;
    let createdAssignments = 0;

    for (const m of matches) {
      const homeName = this.asString(m.homeTeam);
      const awayName = this.asString(m.awayTeam);
      if (!homeName || !awayName) continue;

      // Teams must resolve to real UUIDs (team_id is a cross-service FK). When
      // the frontend hasn't mapped a team name yet, skip that match — it will be
      // created once the mapping is provided (same rule as MATCH_SHEET).
      const homeTeamId = this.resolvePlayer(teamMap, homeName);
      const awayTeamId = this.resolvePlayer(teamMap, awayName);
      if (!homeTeamId || !awayTeamId) {
        this.logger.warn(
          `Skipping appointment "${homeName} vs ${awayName}": unresolved team id(s)`,
        );
        continue;
      }

      // Resolve the fixture from the competition name + this match's date,
      // reusing the same hierarchy helpers as MATCH_SHEET.
      const fixtureId = await this.resolveFixture(
        {
          competition: competitionName,
          matchDate: this.asString(m.date),
          matchNumber: this.asNumber(m.matchNumber),
        },
        references,
      );
      if (!fixtureId) {
        this.logger.warn(
          `Skipping appointment "${homeName} vs ${awayName}": no competition name to build a fixture`,
        );
        continue;
      }

      const match = await this.commandBus.execute(
        new CreateMatchCommand({
          fixtureId,
          homeTeamId,
          awayTeamId,
          kickOff: this.toDate(m.date),
          status: 'SCHEDULED',
        }),
      );
      createdMatches++;

      // Build the crew: role → raw name from the sheet.
      const crew: Array<{ role: string; name?: string }> = [
        { role: 'MAIN', name: this.asString(m.mainReferee) },
        { role: 'ASSISTANT_1', name: this.asString(m.assistant1) },
        { role: 'ASSISTANT_2', name: this.asString(m.assistant2) },
        { role: 'FOURTH_OFFICIAL', name: this.asString(m.reserveReferee) },
        { role: 'COMMISSIONER', name: this.asString(m.commissioner) },
        { role: 'REFEREE_ASSESSOR', name: this.asString(m.refereeAssessor) },
      ];

      for (const slot of crew) {
        if (!slot.name) continue;
        await this.commandBus.execute(
          new AssignRefereeCommand({
            matchId: match.id,
            role: slot.role,
            refereeId: this.resolvePlayer(refereeMap, slot.name),
            refereeName: slot.name,
          } as never),
        );
        createdAssignments++;
      }
    }

    this.logger.log(
      `REFEREE_APPOINTMENT: created ${createdMatches} match(es) and ${createdAssignments} referee assignment(s)`,
    );
  }

  private async createMatch(data: Record<string, any>, references: Record<string, string>) {
    const homeTeamId = references.homeTeamId;
    const awayTeamId = references.awayTeamId;

    // A match cannot exist without both teams.
    if (!homeTeamId || !awayTeamId) {
      this.logger.warn(
        'MATCH_SHEET approved without resolved homeTeamId/awayTeamId; skipping match creation',
      );
      return;
    }

    // Un documento siempre actualiza el MISMO partido (idempotencia por
    // sourceDocumentId), aunque se reenvie el evento tras una correccion.
    if (!references.matchId && this.currentDocumentId) {
      const byDocument = await this.matchRepo.findOne({
        where: { sourceDocumentId: this.currentDocumentId },
      });
      if (byDocument) references.matchId = byDocument.id;
    }

    // Reuse an existing match if the admin already linked one.
    if (references.matchId) {
      await this.createEvents(references.matchId, data, references);
      await this.createLineups(references.matchId, data, references);
      await this.deriveStats(references.matchId);
      this.logger.log(`Reusing existing match ${references.matchId} (MATCH_SHEET)`);
      return references.matchId;
    }

    // fixtureId is either supplied by the front, or find-or-created from the
    // Season → Competition → Stage → Fixture chain using the match-sheet data.
    const fixtureId = references.fixtureId || (await this.resolveFixture(data, references));
    if (!fixtureId) {
      this.logger.warn(
        'MATCH_SHEET approved without a resolvable fixture (no fixtureId and no competition data); skipping match creation',
      );
      return;
    }

    const match: any = await this.commandBus.execute(
      new CreateMatchCommand({
        fixtureId,
        homeTeamId,
        awayTeamId,
        stadiumId: references.stadiumId || undefined,
        refereeId: references.refereeId || undefined,
        kickOff: this.toDate(data.matchDate),
        homeScore: this.asNumber(data.homeScore),
        awayScore: this.asNumber(data.awayScore),
        status: this.hasScore(data) ? 'FINISHED' : 'SCHEDULED',
      }),
    );
    if (this.currentDocumentId) {
      await this.matchRepo.update({ id: match.id }, { sourceDocumentId: this.currentDocumentId });
    }

    await this.createEvents(match.id, data, references);
    await this.createLineups(match.id, data, references);
    await this.deriveStats(match.id);
    // CreateMatchHandler already recalculated the table when the match was
    // created directly as FINISHED, so do not trigger a second recalculation
    // here (it would duplicate the realtime event).
    this.logger.log(`Created match ${match.id} from MATCH_SHEET`);
    return match.id;
  }

  /**
   * Materializa player_match_statistic del match a partir de sus eventos y
   * alineación recién importados. Tolerante a fallos: no debe romper la ingesta.
   */
  private async deriveStats(matchId: string): Promise<void> {
    try {
      await this.playerStatsDerivation.deriveForMatch(matchId);
    } catch (err: any) {
      this.logger.warn(`Player stats derivation failed for match ${matchId}: ${err.message}`);
    }
  }

  /**
   * Find-or-creates the Season → Competition → Stage → Fixture chain from the
   * match-sheet data, so the frontend does not have to manage that hierarchy.
   * Returns the fixtureId, or undefined if there isn't enough data (no
   * competition name) to build it.
   *
   * Derivation:
   *   - Season: from the year of matchDate (e.g. 2024 → code "2024", Jan–Dec).
   *   - Competition: by name from data.competition (find-or-create under season).
   *   - Stage: a single default "Regular Season" ROUND_ROBIN stage per competition.
   *   - Fixture: by matchdayNumber (data.matchNumber, defaulting to 1) under stage.
   */
  private async resolveFixture(
    data: Record<string, any>,
    references: Record<string, string> = {},
  ): Promise<string | undefined> {
    const competitionName = this.asString(data.competition);
    if (!competitionName) return undefined;

    const kickOff = this.toDate(data.matchDate);
    const year = (kickOff ?? new Date()).getUTCFullYear();

    const season = await this.findOrCreateSeason(year);
    const competition = await this.findOrCreateCompetition(
      competitionName,
      season.id,
      this.competitionScope(references),
    );
    const stage = await this.findOrCreateStage(competition.id);
    const fixture = await this.findOrCreateFixture(
      stage.id,
      this.asNumber(data.matchNumber) ?? 1,
      kickOff,
    );

    this.logger.log(
      `Resolved fixture ${fixture.id} (season ${season.code} / competition "${competitionName}" / matchday ${fixture.matchdayNumber})`,
    );
    return fixture.id;
  }

  private async findOrCreateSeason(year: number): Promise<SeasonOrmEntity> {
    const code = String(year);
    const existing = await this.seasonRepo.findOne({ where: { code } });
    if (existing) return existing;
    return this.seasonRepo.save(
      this.seasonRepo.create({
        code,
        name: `Season ${year}`,
        startDate: new Date(Date.UTC(year, 0, 1)),
        endDate: new Date(Date.UTC(year, 11, 31)),
        isActive: true,
      }),
    );
  }

  private async findOrCreateCompetition(
    name: string,
    seasonId: string,
    scope?: { federationId: string; countryCode: string },
  ): Promise<CompetitionOrmEntity> {
    const existing = await this.competitionRepo
      .createQueryBuilder('c')
      .where('c.seasonId = :seasonId', { seasonId })
      .andWhere('LOWER(c.name) = LOWER(:name)', { name })
      .getOne();
    if (existing) {
      // Only fill a missing scope. Never overwrite an explicitly curated
      // competition (and never infer scope from team names).
      const canFill = scope && !existing.countryCode && !existing.federationId;
      const canFillFederation =
        scope && existing.countryCode === scope.countryCode && !existing.federationId;
      const canFillCountry =
        scope && existing.federationId === scope.federationId && !existing.countryCode;
      if (canFill) {
        existing.countryCode = scope.countryCode;
        existing.federationId = scope.federationId;
        return this.competitionRepo.save(existing);
      }
      if (canFillFederation) {
        existing.federationId = scope.federationId;
        return this.competitionRepo.save(existing);
      }
      if (canFillCountry) {
        existing.countryCode = scope.countryCode;
        return this.competitionRepo.save(existing);
      }
      return existing;
    }

    // code must be unique across competitions; scope it with the season.
    const code = `${this.slugCode(name)}-${(await this.seasonRepo.findOne({ where: { id: seasonId } }))?.code ?? 'NA'}`;
    return this.competitionRepo.save(
      this.competitionRepo.create({
        seasonId,
        name,
        code: code.slice(0, 30),
        competitionType: 'LEAGUE',
        gender: 'MASCULINE',
        countryCode: scope?.countryCode,
        federationId: scope?.federationId,
        isActive: true,
      }),
    );
  }

  /**
   * Reads the competition scope explicitly confirmed during review. Both
   * values are required: a federation without its ISO country is ambiguous,
   * so we leave the competition untouched rather than guessing.
   */
  private competitionScope(
    references: Record<string, string>,
  ): { federationId: string; countryCode: string } | undefined {
    const federationId = this.asString(references.competitionFederationId);
    const countryCode = this.asString(references.competitionCountryCode)?.toUpperCase();
    if (!federationId || !countryCode || !/^[A-Z]{2}$/.test(countryCode)) {
      return undefined;
    }
    return { federationId, countryCode };
  }

  private async findOrCreateStage(competitionId: string): Promise<StageOrmEntity> {
    const existing = await this.stageRepo.findOne({ where: { competitionId } });
    if (existing) return existing;
    return this.stageRepo.save(
      this.stageRepo.create({
        competitionId,
        name: 'Regular Season',
        stageType: 'ROUND_ROBIN',
        sortOrder: 1,
        isActive: true,
      }),
    );
  }

  private async findOrCreateFixture(
    stageId: string,
    matchdayNumber: number,
    scheduledDate?: Date,
  ): Promise<FixtureOrmEntity> {
    const existing = await this.fixtureRepo.findOne({ where: { stageId, matchdayNumber } });
    if (existing) return existing;
    return this.fixtureRepo.save(
      this.fixtureRepo.create({
        stageId,
        matchdayNumber,
        label: `Matchday ${matchdayNumber}`,
        scheduledDate,
      }),
    );
  }

  /** UPPER-SNAKE short code from a competition name (for the unique code column). */
  private slugCode(name: string): string {
    return name
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24);
  }

  /**
   * Persists both teams' lineups (starters + substitutes) from the match sheet.
   * homeLineup/awayLineup come from extraction; players are linked by the
   * frontend-supplied playerMap when possible, otherwise the raw name is kept.
   * Idempotent: existing lineup rows for the match are cleared first, so
   * re-approving a corrected sheet replaces rather than duplicates.
   */
  private async createLineups(
    matchId: string,
    data: Record<string, any>,
    references: Record<string, string>,
  ) {
    const home = Array.isArray(data.homeLineup) ? data.homeLineup : [];
    const away = Array.isArray(data.awayLineup) ? data.awayLineup : [];
    if (home.length === 0 && away.length === 0) return;

    const playerMap = this.parsePlayerMap(references.playerMap);
    const rows: Partial<MatchLineupOrmEntity>[] = [];

    const build = (list: any[], teamId?: string) => {
      if (!teamId) return;
      for (const p of list) {
        const name = this.asString(p.name);
        if (!name) continue;
        const role = this.asString(p.role)?.toUpperCase();
        rows.push({
          matchId,
          teamId,
          playerId: this.resolvePlayer(playerMap, name),
          playerName: name,
          role: role === 'R' ? 'SUBSTITUTE' : 'STARTER',
          shirtNumber: this.asNumber(p.shirtNumber),
          isCaptain: role === 'C',
          isGoalkeeper: role === 'GK' || p.isGoalkeeper === true,
        });
      }
    };

    build(home, references.homeTeamId);
    build(away, references.awayTeamId);

    if (rows.length === 0) return;

    // Replace any prior lineup rows for this match (idempotent re-approval).
    await this.lineupRepo.delete({ matchId });
    await this.lineupRepo.save(rows);
    this.logger.log(`Match ${matchId}: persisted ${rows.length} lineup row(s)`);
  }

  /**
   * Creates MatchEvents (goals, cards, substitutions) linking players by the
   * frontend-supplied name→UUID map. Events whose player can't be resolved are
   * skipped (they need a player_id FK).
   */
  private async createEvents(
    matchId: string,
    data: Record<string, any>,
    references: Record<string, string>,
  ) {
    const playerMap = this.parsePlayerMap(references.playerMap);
    const homeTeamId = references.homeTeamId;
    const awayTeamId = references.awayTeamId;

    const teamIdFor = (team?: string): string | undefined =>
      team === 'AWAY' ? awayTeamId : homeTeamId;

    const goals = Array.isArray(data.goals) ? data.goals : [];
    const yellowCards = Array.isArray(data.yellowCards) ? data.yellowCards : [];
    const redCards = Array.isArray(data.redCards) ? data.redCards : [];
    const substitutions = Array.isArray(data.substitutions) ? data.substitutions : [];

    // Re-approval replaces events from this same document. Manual events
    // (source_document_id IS NULL) are never touched. This also avoids
    // re-emitting goal notifications for the same sheet.
    if (this.currentDocumentId) {
      await this.matchEventRepo.delete({
        matchId,
        sourceDocumentId: this.currentDocumentId,
      });
    }

    let created = 0;
    let skipped = 0;

    const emit = async (
      eventType: string,
      minute: unknown,
      playerName: unknown,
      team: unknown,
      secondaryName?: unknown,
      sourceEventKey?: string,
    ) => {
      const teamId = teamIdFor(this.asString(team));
      const playerId = this.resolvePlayer(playerMap, this.asString(playerName));
      if (!teamId || !playerId) {
        skipped++;
        return;
      }
      await this.commandBus.execute(
        new CreateMatchEventCommand({
          matchId,
          eventType,
          minute: this.asNumber(minute) ?? 0,
          teamId,
          playerId,
          secondaryPlayerId: this.resolvePlayer(playerMap, this.asString(secondaryName)),
          sourceDocumentId: this.currentDocumentId,
          sourceEventKey,
        }),
      );
      created++;
    };

    let goalIndex = 0;
    let yellowIndex = 0;
    let redIndex = 0;
    let substitutionIndex = 0;
    for (const g of goals) {
      await emit('GOAL', g.minute, g.playerName, g.team, undefined, `goal:${goalIndex++}`);
    }
    for (const c of yellowCards) {
      await emit(
        'YELLOW_CARD',
        c.minute,
        c.playerName,
        c.team,
        undefined,
        `yellow:${yellowIndex++}`,
      );
    }
    for (const c of redCards) {
      await emit('RED_CARD', c.minute, c.playerName, c.team, undefined, `red:${redIndex++}`);
    }
    for (const s of substitutions) {
      await emit(
        'SUBSTITUTION',
        s.minute,
        s.playerOut,
        s.team,
        s.playerIn,
        `substitution:${substitutionIndex++}`,
      );
    }

    if (created > 0 || skipped > 0) {
      this.logger.log(
        `Match ${matchId}: created ${created} event(s), skipped ${skipped} (unresolved player/team)`,
      );
    }
  }

  private parsePlayerMap(raw?: string): Record<string, string> {
    if (!raw) return {};
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private resolvePlayer(map: Record<string, string>, name?: string): string | undefined {
    if (!name) return undefined;
    if (map[name]) return map[name];
    // Case-insensitive fallback.
    const key = Object.keys(map).find((k) => k.toLowerCase() === name.toLowerCase());
    return key ? map[key] : undefined;
  }

  private hasScore(data: Record<string, any>): boolean {
    return this.asNumber(data.homeScore) != null || this.asNumber(data.awayScore) != null;
  }

  private toDate(value?: string): Date | undefined {
    if (!value) return undefined;
    const date = new Date(value);
    return isNaN(date.getTime()) ? undefined : date;
  }

  private asString(value: unknown): string | undefined {
    if (value == null) return undefined;
    return String(value).trim() || undefined;
  }

  private asNumber(value: unknown): number | undefined {
    if (value == null) return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  }
}
