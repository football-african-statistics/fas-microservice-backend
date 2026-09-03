import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService, EVENTS, IngestionApprovedPayload, DomainEvent } from '@fas/shared';
import { CreatePlayerCommand } from '@application/commands/player/create-player.command';
import { CreateCoachCommand } from '@application/commands/coach/create-coach.command';
import { CreateRefereeCommand } from '@application/commands/referee/create-referee.command';
import { CreatePlayerInput } from '@interfaces/graphql/inputs/create-player.input';
import { CreateCoachInput } from '@interfaces/graphql/inputs/create-coach.input';
import { CreateRefereeInput } from '@interfaces/graphql/inputs/create-referee.input';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { PlayerInternationalCapOrmEntity } from '@infrastructure/persistence/postgres/entities/player-international-cap.orm-entity';
import { PlayerAchievementOrmEntity } from '@infrastructure/persistence/postgres/entities/player-achievement.orm-entity';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';

type PlayerRole = 'GOALKEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'FORWARD';

@Injectable()
export class IngestionEventListener implements OnModuleInit {
  private readonly logger = new Logger(IngestionEventListener.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly commandBus: CommandBus,
    @InjectRepository(PlayerOrmEntity)
    private readonly playerRepo: Repository<PlayerOrmEntity>,
    @InjectRepository(PlayerInternationalCapOrmEntity)
    private readonly capRepo: Repository<PlayerInternationalCapOrmEntity>,
    @InjectRepository(PlayerAchievementOrmEntity)
    private readonly achievementRepo: Repository<PlayerAchievementOrmEntity>,
    @InjectRepository(CoachOrmEntity)
    private readonly coachRepo: Repository<CoachOrmEntity>,
    @InjectRepository(RefereeOrmEntity)
    private readonly refereeRepo: Repository<RefereeOrmEntity>,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(EVENTS.INGESTION_APPROVED, (event) => this.handle(event));
    this.logger.log(`Listening for ${EVENTS.INGESTION_APPROVED} events`);
  }

  private async handle(event: DomainEvent) {
    const payload = event.payload as unknown as IngestionApprovedPayload;
    const { documentType, extractedData, resolvedReferences } = payload;

    try {
      switch (documentType) {
        case 'PLAYER_CV':
          await this.upsertPlayer(extractedData, resolvedReferences);
          break;
        case 'SQUAD_LIST':
          await this.createSquadPlayers(extractedData, resolvedReferences);
          break;
        case 'COACH_PROFILE':
          await this.upsertCoach(extractedData, resolvedReferences);
          break;
        case 'REFEREE_PROFILE':
          await this.upsertReferee(extractedData, resolvedReferences);
          break;
        default:
          this.logger.warn(
            `Unhandled ingestion.approved for documentType "${documentType}" (may require another service)`,
          );
      }
    } catch (err: any) {
      this.logger.error(
        `Failed to create entity from ingestion ${payload.documentId} (${documentType}): ${err.message}`,
      );
    }
  }

  private async upsertPlayer(data: Record<string, any>, references: Record<string, string>) {
    const firstName = this.asString(data.firstName) ?? this.asString(data.name) ?? 'Unknown';
    const lastName = this.asString(data.lastName) ?? 'Unknown';
    const dob = this.toIsoDate(data.dateOfBirth);

    // 1. Admin chose to reuse an existing player.
    if (references.playerId) {
      await this.persistPlayerCareer(references.playerId, data, references);
      this.logger.log(`Reusing existing PLAYER ${references.playerId} (PLAYER_CV)`);
      return references.playerId;
    }

    // 2. Find-or-create by name to avoid duplicates.
    const existing = await this.playerRepo.findOne({
      where: { firstName, lastName },
    });
    if (existing) {
      await this.persistPlayerCareer(existing.id, data, references);
      this.logger.log(`Reusing existing PLAYER ${existing.id} found by name`);
      return existing.id;
    }

    const input: CreatePlayerInput = {
      firstName,
      lastName,
      dateOfBirth: dob,
      nationality: this.nationality(data.nationality),
      position: this.playerRole(data.position),
      teamId: references.currentClubId || references.currentClub || undefined,
      shirtNumber: this.asNumber(data.shirtNumber),
      heightCm: this.asNumber(data.heightCm),
      weightKg: this.asNumber(data.weightKg),
      preferredFoot: this.preferredFoot(data.preferredFoot),
    };
    const entity = await this.commandBus.execute(new CreatePlayerCommand(input));
    await this.persistPlayerCareer(entity.id, data, references);
    this.logger.log(`Created PLAYER ${entity.id} from PLAYER_CV`);
    return entity.id;
  }

  /**
   * Persists international caps and achievements linked to the player, resolving
   * team names to Team UUIDs via `references.teamMap` (JSON string name→uuid).
   *
   * - caps: require a resolved team_id (the player's national team). Caps whose
   *   team can't be resolved are SKIPPED. opponent_team_id is optional.
   * - achievements: team_id is optional (an individual honor may have no club).
   */
  private async persistPlayerCareer(
    playerId: string,
    data: Record<string, any>,
    references: Record<string, string>,
  ) {
    const teamMap = this.parseTeamMap(references.teamMap);
    const caps = Array.isArray(data.internationalCaps) ? data.internationalCaps : [];
    const achievements = Array.isArray(data.achievements) ? data.achievements : [];

    if (caps.length > 0) {
      const resolvedCaps = caps
        .map((c: Record<string, any>) => {
          const teamId = this.resolveTeam(teamMap, this.asString(c.team));
          if (!teamId) return null; // required — skip unresolved caps
          return {
            playerId,
            date: c.date ? this.toDate(c.date) : undefined,
            teamId,
            opponentTeamId: this.resolveTeam(teamMap, this.asString(c.opponent)),
            competition: this.asString(c.competition),
          };
        })
        .filter((c): c is NonNullable<typeof c> => c !== null);

      if (resolvedCaps.length > 0) {
        await this.capRepo.save(resolvedCaps);
      }
      this.logger.log(
        `Persisted ${resolvedCaps.length}/${caps.length} international caps for player ${playerId} (skipped ${caps.length - resolvedCaps.length} with unresolved team)`,
      );
    }

    if (achievements.length > 0) {
      await this.achievementRepo.save(
        achievements.map((a: Record<string, any>) => ({
          playerId,
          title: this.asString(a.title) ?? 'Unknown',
          year: this.asNumber(a.year),
          teamId: this.resolveTeam(teamMap, this.asString(a.club)),
        })),
      );
      this.logger.log(`Persisted ${achievements.length} achievements for player ${playerId}`);
    }
  }

  private parseTeamMap(raw?: string): Record<string, string> {
    if (!raw) return {};
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private resolveTeam(map: Record<string, string>, name?: string): string | undefined {
    if (!name) return undefined;
    if (map[name]) return map[name];
    const key = Object.keys(map).find((k) => k.toLowerCase() === name.toLowerCase());
    return key ? map[key] : undefined;
  }

  private async createSquadPlayers(data: Record<string, any>, references: Record<string, string>) {
    // A squad list can be a single team (data.players) or a two-team media list
    // (data.homeTeam / data.awayTeam). Handle both.
    const groups: { players: any[]; teamId?: string }[] = [];

    if (Array.isArray(data.players)) {
      groups.push({
        players: data.players,
        teamId: references.teamId || references.currentClubId || undefined,
      });
    }
    if (data.homeTeam?.players) {
      groups.push({ players: data.homeTeam.players, teamId: references.homeTeamId });
    }
    if (data.awayTeam?.players) {
      groups.push({ players: data.awayTeam.players, teamId: references.awayTeamId });
    }

    let created = 0;
    let reused = 0;

    for (const group of groups) {
      const players = Array.isArray(group.players) ? group.players : [];
      for (const p of players) {
        const { firstName, lastName } = this.splitName(this.asString(p.name));
        if (!lastName && !firstName) continue;

        const existing = await this.playerRepo.findOne({ where: { firstName, lastName } });
        if (existing) {
          reused++;
          continue;
        }

        const input: CreatePlayerInput = {
          firstName,
          lastName: lastName || 'Unknown',
          dateOfBirth: this.toIsoDate(p.dateOfBirth),
          nationality: this.nationality(p.nationality),
          position: this.playerRole(p.role ?? p.position),
          teamId: group.teamId,
          shirtNumber: this.asNumber(p.shirtNumber),
        };
        await this.commandBus.execute(new CreatePlayerCommand(input));
        created++;
      }
    }

    this.logger.log(`SQUAD_LIST: created ${created} PLAYER(s), reused ${reused} existing`);
  }

  private async upsertCoach(data: Record<string, any>, references: Record<string, string>) {
    const firstName = this.asString(data.firstName) ?? this.asString(data.name) ?? 'Unknown';
    const lastName = this.asString(data.lastName) ?? 'Unknown';

    if (references.coachId) {
      this.logger.log(`Reusing existing coach ${references.coachId} (COACH_PROFILE)`);
      return references.coachId;
    }

    const existing = await this.coachRepo.findOne({
      where: { firstName, lastName },
    });
    if (existing) {
      this.logger.log(`Reusing existing coach ${existing.id} found by name`);
      return existing.id;
    }

    const input: CreateCoachInput = {
      firstName,
      lastName,
      dateOfBirth: this.toIsoDate(data.dateOfBirth),
      nationality: this.nationality(data.nationality),
      languages: this.toStringArray(data.languages) ?? [],
      licenseType: this.asString(data.licenseType) ?? 'UNKNOWN',
      currentTeamId: references.currentTeamId || references.currentClubId || undefined,
      contractUntil: data.contractUntil ? this.toIsoDate(data.contractUntil) : undefined,
      assistantName: this.asString(data.assistantName),
    };
    const entity = await this.commandBus.execute(new CreateCoachCommand(input));
    this.logger.log(`Created coach ${entity.id} from COACH_PROFILE`);
    return entity.id;
  }

  private async upsertReferee(data: Record<string, any>, references: Record<string, string>) {
    const firstName = this.asString(data.firstName) ?? this.asString(data.name) ?? 'Unknown';
    const lastName = this.asString(data.lastName) ?? 'Unknown';

    if (references.refereeId) {
      this.logger.log(`Reusing existing referee ${references.refereeId} (REFEREE_PROFILE)`);
      return references.refereeId;
    }

    const existing = await this.refereeRepo.findOne({
      where: { firstName, lastName },
    });
    if (existing) {
      this.logger.log(`Reusing existing referee ${existing.id} found by name`);
      return existing.id;
    }

    const federationId = references.federationId || references.federation || '';
    if (!federationId) {
      this.logger.warn(
        'REFEREE_PROFILE approved without a resolved federationId; skipping creation',
      );
      return;
    }

    const input: CreateRefereeInput = {
      federationId,
      firstName,
      lastName,
      dateOfBirth: this.toIsoDate(data.dateOfBirth),
      badgeType: this.asString(data.badgeType) ?? 'NATIONAL_B',
      nationality: this.nationality(data.nationality),
      city: this.asString(data.city) ?? '',
      isFifaBadge: data.isFifaBadge ?? false,
      refereeDivision: this.asNumber(data.refereeDivision) ?? 1,
    };
    const entity = await this.commandBus.execute(new CreateRefereeCommand(input));
    this.logger.log(`Created referee ${entity.id} from REFEREE_PROFILE`);
    return entity.id;
  }

  /** Splits an African `APELLIDO FirstName...` name into lastName / firstName. */
  private splitName(full?: string | null): { firstName: string; lastName: string } {
    if (!full) return { firstName: '', lastName: '' };
    // Strip trailing role markers like "(C)", "(GK)", "(G)".
    const clean = full.replace(/\s*\((?:C|GK|G|VC)\)\s*$/i, '').trim();
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return { firstName: '', lastName: parts[0] };
    return { firstName: parts.slice(1).join(' '), lastName: parts[0] };
  }

  private playerRole(role?: string): PlayerRole {
    const r = (role || '').toLowerCase();
    if (r.includes('gol') || r.includes('goalkeeper') || r.includes('keeper')) return 'GOALKEEPER';
    if (r.includes('def')) return 'DEFENDER';
    if (r.includes('mil') || r.includes('mid') || r.includes('wing')) return 'MIDFIELDER';
    if (r.includes('att') || r.includes('strik') || r.includes('forward') || r.includes('dela'))
      return 'FORWARD';
    return 'DEFENDER';
  }

  private preferredFoot(foot?: string): string {
    const f = (foot || '').toUpperCase();
    if (f.includes('GAU')) return 'LEFT';
    if (f.includes('AMB')) return 'AMBIDEXTROUS';
    if (f.includes('RIGHT') || f.includes('DERECHA') || f.includes('DROIT')) return 'RIGHT';
    return 'RIGHT';
  }

  private nationality(nat?: string): string {
    const n = (nat || '').toUpperCase();
    if (n.length === 3) return n;
    return 'XXX';
  }

  private toIsoDate(value?: string): string {
    if (!value) return '2000-01-01';
    const date = new Date(value);
    if (!isNaN(date.getTime())) return date.toISOString().slice(0, 10);
    return '2000-01-01';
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

  private toStringArray(value: unknown): string[] | undefined {
    if (Array.isArray(value)) return value.map(String);
    return undefined;
  }
}
