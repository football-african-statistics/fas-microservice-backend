import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService, EVENTS, IngestionApprovedPayload, DomainEvent } from '@fas/shared';
import { CreateMatchCommand } from '@application/commands/match/create-match.command';
import { CreateMatchEventCommand } from '@application/commands/match-event/create-match-event.command';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';

/**
 * Listens for approved MATCH_SHEET documents and creates the real Match
 * (+ MatchEvents) in competitions-service.
 *
 * All entity references (teams, referee, fixture, stadium, players) must be
 * resolved by the frontend during review and passed in `resolvedReferences`,
 * because a Match requires a fixtureId (NOT NULL) tied to the
 * competition → stage → fixture hierarchy, which cannot be safely invented here.
 *
 * Expected resolvedReferences for MATCH_SHEET:
 *   - homeTeamId  (required)
 *   - awayTeamId  (required)
 *   - fixtureId   (required — Match FK is NOT NULL)
 *   - refereeId   (optional)
 *   - stadiumId   (optional)
 *   - playerMap   (optional JSON string: { "PLAYER NAME": "player-uuid", ... }) to link events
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
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(EVENTS.INGESTION_APPROVED, (event) => this.handle(event));
    this.logger.log(`Listening for ${EVENTS.INGESTION_APPROVED} events`);
  }

  private async handle(event: DomainEvent) {
    const payload = event.payload as unknown as IngestionApprovedPayload;
    const { documentType, extractedData, resolvedReferences } = payload;

    // Only MATCH_SHEET is handled here; other types belong to teams-service.
    if (documentType !== 'MATCH_SHEET') return;

    try {
      await this.createMatch(extractedData, resolvedReferences || {});
    } catch (err: any) {
      this.logger.error(
        `Failed to create match from ingestion ${payload.documentId}: ${err.message}`,
      );
    }
  }

  private async createMatch(data: Record<string, any>, references: Record<string, string>) {
    const homeTeamId = references.homeTeamId;
    const awayTeamId = references.awayTeamId;
    const fixtureId = references.fixtureId;

    // A match cannot exist without both teams and a fixture.
    if (!homeTeamId || !awayTeamId) {
      this.logger.warn(
        'MATCH_SHEET approved without resolved homeTeamId/awayTeamId; skipping match creation',
      );
      return;
    }
    if (!fixtureId) {
      this.logger.warn(
        'MATCH_SHEET approved without a resolved fixtureId (required); skipping match creation',
      );
      return;
    }

    // Reuse an existing match if the admin already linked one.
    if (references.matchId) {
      await this.createEvents(references.matchId, data, references);
      await this.createLineups(references.matchId, data, references);
      this.logger.log(`Reusing existing match ${references.matchId} (MATCH_SHEET)`);
      return references.matchId;
    }

    const match = await this.commandBus.execute(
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

    await this.createEvents(match.id, data, references);
    await this.createLineups(match.id, data, references);
    this.logger.log(`Created match ${match.id} from MATCH_SHEET`);
    return match.id;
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

    let created = 0;
    let skipped = 0;

    const emit = async (
      eventType: string,
      minute: unknown,
      playerName: unknown,
      team: unknown,
      secondaryName?: unknown,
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
        }),
      );
      created++;
    };

    for (const g of goals) await emit('GOAL', g.minute, g.playerName, g.team);
    for (const c of yellowCards) await emit('YELLOW_CARD', c.minute, c.playerName, c.team);
    for (const c of redCards) await emit('RED_CARD', c.minute, c.playerName, c.team);
    for (const s of substitutions)
      await emit('SUBSTITUTION', s.minute, s.playerOut, s.team, s.playerIn);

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
