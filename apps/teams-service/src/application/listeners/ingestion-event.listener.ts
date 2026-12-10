import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import {
  EventBusService,
  EVENTS,
  IngestionApprovedPayload,
  DomainEvent,
  MediaService,
} from '@fas/shared';
import { CreatePlayerCommand } from '@application/commands/player/create-player.command';
import {
  findShirtNumberHolder,
  releaseShirtNumber,
} from '@application/commands/player/shirt-number';
import { CreateCoachCommand } from '@application/commands/coach/create-coach.command';
import { CreateRefereeCommand } from '@application/commands/referee/create-referee.command';
import { CreateRefereeEvaluationCommand } from '@application/commands/referee-evaluation/create-referee-evaluation.command';
import { CreateAcademyCommand } from '@application/commands/academy/create-academy.command';
import { UpdateAcademyCommand } from '@application/commands/academy/update-academy.command';
import { CreatePlayerInput } from '@interfaces/graphql/inputs/create-player.input';
import { CreateCoachInput } from '@interfaces/graphql/inputs/create-coach.input';
import { CreateRefereeInput } from '@interfaces/graphql/inputs/create-referee.input';
import { CreateRefereeEvaluationInput } from '@interfaces/graphql/inputs/create-referee-evaluation.input';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { PlayerInternationalCapOrmEntity } from '@infrastructure/persistence/postgres/entities/player-international-cap.orm-entity';
import { PlayerAchievementOrmEntity } from '@infrastructure/persistence/postgres/entities/player-achievement.orm-entity';
import { PlayerAttributeOrmEntity } from '@infrastructure/persistence/postgres/entities/player-attribute.orm-entity';
import { PlayerAttributeScoreOrmEntity } from '@infrastructure/persistence/postgres/entities/player-attribute-score.orm-entity';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';
import { parseProfileImageCrop } from './profile-image-crop';

type PlayerRole = 'GOALKEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'FORWARD';

@Injectable()
export class IngestionEventListener implements OnModuleInit {
  private readonly logger = new Logger(IngestionEventListener.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly commandBus: CommandBus,
    private readonly mediaService: MediaService,
    @InjectRepository(PlayerOrmEntity)
    private readonly playerRepo: Repository<PlayerOrmEntity>,
    @InjectRepository(PlayerInternationalCapOrmEntity)
    private readonly capRepo: Repository<PlayerInternationalCapOrmEntity>,
    @InjectRepository(PlayerAchievementOrmEntity)
    private readonly achievementRepo: Repository<PlayerAchievementOrmEntity>,
    @InjectRepository(PlayerAttributeOrmEntity)
    private readonly attributeRepo: Repository<PlayerAttributeOrmEntity>,
    @InjectRepository(PlayerAttributeScoreOrmEntity)
    private readonly attributeScoreRepo: Repository<PlayerAttributeScoreOrmEntity>,
    @InjectRepository(CoachOrmEntity)
    private readonly coachRepo: Repository<CoachOrmEntity>,
    @InjectRepository(RefereeOrmEntity)
    private readonly refereeRepo: Repository<RefereeOrmEntity>,
    @InjectRepository(AcademyOrmEntity)
    private readonly academyRepo: Repository<AcademyOrmEntity>,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(EVENTS.INGESTION_APPROVED, (event) => this.handle(event));
    this.logger.log(`Listening for ${EVENTS.INGESTION_APPROVED} events`);
  }

  /** Documento que disparo el evento: clave de idempotencia para no duplicar entidades. */
  private currentDocumentId?: string;

  private async handle(event: DomainEvent) {
    const payload = event.payload as unknown as IngestionApprovedPayload;
    const { documentType, extractedData, resolvedReferences } = payload;
    this.currentDocumentId = payload.documentId;

    try {
      let entityId: string | undefined;
      switch (documentType) {
        case 'PLAYER_CV':
          entityId = await this.upsertPlayer(extractedData, resolvedReferences);
          break;
        case 'SQUAD_LIST':
          await this.createSquadPlayers(extractedData, resolvedReferences);
          break;
        case 'COACH_PROFILE':
          entityId = await this.upsertCoach(extractedData, resolvedReferences);
          break;
        case 'REFEREE_PROFILE':
          entityId = await this.upsertReferee(extractedData, resolvedReferences);
          break;
        case 'REFEREE_LIST':
          await this.createRefereeList(extractedData, resolvedReferences);
          break;
        case 'REFEREE_EVALUATION':
          await this.createRefereeEvaluations(extractedData, resolvedReferences);
          break;
        case 'ACADEMY':
          entityId = await this.upsertAcademy(extractedData, resolvedReferences);
          break;
        default:
          this.logger.warn(
            `Unhandled ingestion.approved for documentType "${documentType}" (may require another service)`,
          );
      }
      if (entityId) {
        await this.eventBus.publish(
          EVENTS.INGESTION_ENTITY_CREATED,
          { documentId: payload.documentId, entityType: documentType, entityId },
          'teams-service',
        );
        this.logger.log(
          `Published ingestion.entity-created: document ${payload.documentId} -> ${documentType}/${entityId}`,
        );
      }
    } catch (err: any) {
      this.logger.error(
        `Failed to create entity from ingestion ${payload.documentId} (${documentType}): ${err.message}`,
      );
    }
  }

  /**
   * Creates or updates an academy from an approved ACADEMY document.
   *
   * Academies are not clubs: an academy may optionally point to a senior team,
   * but a name containing "Academy" must not create or merge a Team.
   */
  private async upsertAcademy(
    data: Record<string, any>,
    references: Record<string, string>,
  ): Promise<string> {
    const name = this.asString(data.name);
    if (!name) throw new Error('Academy document has no name');

    const countryCode =
      this.normalizeCountryCode(data.countryCode) ??
      this.normalizeCountryCode(references.federationCountryCode) ??
      this.normalizeCountryCode(references.countryCode);
    if (!countryCode) throw new Error(`Academy "${name}" has no valid country code`);

    const payload = {
      name,
      countryCode,
      federationId: this.isUuid(references.federationId) ? references.federationId : undefined,
      city: this.asString(data.city),
      founded: this.asNumber(data.founded),
      founder: this.asString(data.founder),
      website: this.asString(data.website),
      gender: this.normalizeGender(data.gender),
      ageGroups: this.toAgeGroups(data.ageGroups),
      description: this.asString(data.description),
      logoUrl: this.asString(data.logoUrl),
      seniorTeamId: this.resolveSeniorTeam(data, references),
    };

    const existingId = this.isUuid(references.academyId) ? references.academyId : undefined;
    if (existingId) {
      const updated = await this.commandBus.execute(
        new UpdateAcademyCommand({ id: existingId, ...payload }),
      );
      await this.academyRepo.update(
        { id: existingId },
        { sourceDocumentId: this.currentDocumentId },
      );
      return updated.id;
    }

    const byDocument = this.currentDocumentId
      ? await this.academyRepo.findOne({
          where: { sourceDocumentId: this.currentDocumentId },
        })
      : null;
    if (byDocument) {
      const updated = await this.commandBus.execute(
        new UpdateAcademyCommand({ id: byDocument.id, ...payload }),
      );
      return updated.id;
    }

    const existing = await this.academyRepo.findOne({
      where: {
        name: Raw((alias) => `LOWER(${alias}) = :name`, { name: name.toLowerCase() }),
        countryCode,
      },
    });
    if (existing) {
      const updated = await this.commandBus.execute(
        new UpdateAcademyCommand({ id: existing.id, ...payload }),
      );
      await this.academyRepo.update(
        { id: existing.id },
        { sourceDocumentId: this.currentDocumentId },
      );
      this.logger.log(`Reusing existing ACADEMY ${existing.id} (${name})`);
      return updated.id;
    }

    const created = await this.commandBus.execute(new CreateAcademyCommand(payload));
    if (this.currentDocumentId) {
      await this.academyRepo.update(
        { id: created.id },
        { sourceDocumentId: this.currentDocumentId },
      );
    }
    this.logger.log(`Created ACADEMY ${created.id} from ACADEMY document`);
    return created.id;
  }

  private resolveSeniorTeam(
    data: Record<string, any>,
    references: Record<string, string>,
  ): string | undefined {
    if (this.isUuid(references.seniorTeamId)) return references.seniorTeamId;
    if (this.isUuid(references.seniorTeam)) return references.seniorTeam;
    const teamMap = this.parseTeamMap(references.teamMap);
    const seniorName = this.asString(data.seniorTeam);
    return seniorName ? this.resolveTeam(teamMap, seniorName) : undefined;
  }

  private normalizeCountryCode(value: unknown): string | undefined {
    const raw = this.asString(value);
    if (!raw) return undefined;
    const upper = raw.toUpperCase();
    return /^[A-Z]{2}$/.test(upper) ? upper : undefined;
  }

  private normalizeGender(value: unknown): string {
    const raw = this.asString(value)?.toUpperCase();
    if (raw === 'MALE' || raw === 'M') return 'MALE';
    if (raw === 'FEMALE' || raw === 'F') return 'FEMALE';
    if (raw === 'MIXED') return 'MIXED';
    return 'UNKNOWN';
  }

  private toAgeGroups(value: unknown): number[] {
    if (!Array.isArray(value)) return [];
    return [
      ...new Set(value.map(Number).filter((age) => Number.isInteger(age) && age >= 5 && age <= 23)),
    ].sort((a, b) => a - b);
  }

  private async upsertPlayer(data: Record<string, any>, references: Record<string, string>) {
    const firstName = this.asString(data.firstName) ?? this.asString(data.name) ?? 'Unknown';
    const lastName = this.asString(data.lastName) ?? 'Unknown';
    const dob = this.toIsoDate(data.dateOfBirth);

    // Resolved current-club UUID sent by the front (validated as a real UUID
    // so a raw club name never leaks into team_id).
    const teamId = this.resolveClubId(references);

    // 1. Admin chose to reuse an existing player.
    if (references.playerId) {
      await this.applyCurrentClub(references.playerId, teamId);
      await this.applyPlayerContact(references.playerId, data);
      await this.applyProfileImage(references.playerId, data);
      await this.persistPlayerCareer(references.playerId, data, references);
      this.logger.log(`Reusing existing PLAYER ${references.playerId} (PLAYER_CV)`);
      return references.playerId;
    }

    // 2. Find-or-create by source document first (deterministic), then by name.
    const byDocument = this.currentDocumentId
      ? await this.playerRepo.findOne({
          where: { sourceDocumentId: this.currentDocumentId, firstName, lastName },
        })
      : null;
    if (byDocument) {
      await this.applyCurrentClub(byDocument.id, teamId);
      await this.applyPlayerContact(byDocument.id, data);
      await this.applyProfileImage(byDocument.id, data);
      await this.persistPlayerCareer(byDocument.id, data, references);
      return byDocument.id;
    }

    const existing = await this.playerRepo.findOne({
      where: { firstName, lastName },
    });
    if (existing) {
      await this.applyCurrentClub(existing.id, teamId);
      await this.applyPlayerContact(existing.id, data);
      await this.applyProfileImage(existing.id, data);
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
      teamId,
      shirtNumber: await this.cvShirtNumber(teamId, this.asNumber(data.shirtNumber)),
      heightCm: this.asNumber(data.heightCm),
      weightKg: this.asNumber(data.weightKg),
      preferredFoot: this.preferredFoot(data.preferredFoot),
      email: this.asString(data.email),
      phone: this.asString(data.phone),
    };
    const entity = await this.commandBus.execute(new CreatePlayerCommand(input));
    if (this.currentDocumentId) {
      await this.playerRepo.update({ id: entity.id }, { sourceDocumentId: this.currentDocumentId });
    }
    await this.applyProfileImage(entity.id, data);
    await this.persistPlayerCareer(entity.id, data, references);
    this.logger.log(`Created PLAYER ${entity.id} from PLAYER_CV`);
    return entity.id;
  }

  /**
   * Pone la foto de perfil del jugador en una ubicación permanente
   * (players/<playerId>/…) y guarda su key en el jugador.
   *
   * Si el admin recortó la foto en el review (`data.profileImageCrop`, data URL
   * JPEG), se sube ese buffer. Si no, se mantiene el comportamiento anterior:
   * copiar la clave S3 elegida en `data.profileImageKey`, que debe estar entre
   * las `imageKeys` extraídas. Ambos caminos desacoplan la foto del documento
   * de ingesta, para que borrarlo no rompa la imagen del jugador.
   */
  private async applyProfileImage(playerId: string, data: Record<string, any>): Promise<void> {
    const crop = parseProfileImageCrop(data.profileImageCrop);
    if (crop) {
      try {
        const { key } = await this.mediaService.upload(
          `players/${playerId}`,
          'avatar.jpg',
          crop.buffer,
          crop.contentType,
        );
        await this.playerRepo.update({ id: playerId }, { imageKey: key });
        this.logger.log(`Set cropped profile image ${key} on player ${playerId}`);
      } catch (err: any) {
        this.logger.error(
          `Failed to upload cropped profile image for player ${playerId}: ${err.message}`,
        );
      }
      return;
    }
    if (data.profileImageCrop) {
      this.logger.warn(`Ignoring invalid profileImageCrop for player ${playerId}`);
    }

    const chosen = this.asString(data.profileImageKey);
    if (!chosen) return;

    // Guard: only accept a key that was part of the extracted images.
    const imageKeys = Array.isArray(data.imageKeys) ? data.imageKeys.map(String) : [];
    if (imageKeys.length > 0 && !imageKeys.includes(chosen)) {
      this.logger.warn(
        `profileImageKey "${chosen}" is not among the document's imageKeys; skipping`,
      );
      return;
    }

    try {
      const { key } = await this.mediaService.copy(chosen, `players/${playerId}`, 'avatar');
      await this.playerRepo.update({ id: playerId }, { imageKey: key });
      this.logger.log(`Set profile image ${key} on player ${playerId}`);
    } catch (err: any) {
      this.logger.error(`Failed to set profile image for player ${playerId}: ${err.message}`);
    }
  }

  /**
   * Resolves the current-club team UUID from the review references. Only accepts
   * a valid UUID (currentClubId, or currentClub when it is itself a UUID) so a
   * plain club name is never stored as team_id.
   */
  private resolveClubId(references: Record<string, string>): string | undefined {
    if (this.isUuid(references.currentClubId)) return references.currentClubId;
    if (this.isUuid(references.currentClub)) return references.currentClub;
    return undefined;
  }

  /**
   * Sets the player's current club when a resolved teamId is provided. Applies
   * on every path (create AND reuse) so approving a CV keeps the club in sync.
   * Never clears an existing team when no club was resolved.
   */
  private async applyCurrentClub(playerId: string, teamId?: string): Promise<void> {
    if (!teamId) return;
    const player = await this.playerRepo.findOne({ where: { id: playerId } });
    const patch: Partial<PlayerOrmEntity> = { teamId };
    // Al cambiar de club, si su dorsal ya está ocupado en el destino lo pierde
    // (un CV no es fuente autoritativa del dorsal del equipo).
    if (
      player &&
      player.teamId !== teamId &&
      (await findShirtNumberHolder(this.playerRepo, teamId, player.shirtNumber, playerId))
    ) {
      patch.shirtNumber = null as unknown as number;
      this.logger.warn(
        `Player ${playerId}: dorsal ${player.shirtNumber} ocupado en el club ${teamId}; se deja sin dorsal`,
      );
    }
    await this.playerRepo.update({ id: playerId }, patch);
    this.logger.log(`Set current club ${teamId} on player ${playerId}`);
  }

  /** Keeps contact details in sync on every PLAYER_CV approval path. */
  private async applyPlayerContact(playerId: string, data: Record<string, any>): Promise<void> {
    const patch: Partial<PlayerOrmEntity> = {};
    const email = this.asString(data.email);
    const phone = this.asString(data.phone);
    if (email) patch.email = email;
    if (phone) patch.phone = phone;
    if (Object.keys(patch).length === 0) return;
    await this.playerRepo.update({ id: playerId }, patch);
    this.logger.log(`Set contact details on player ${playerId}`);
  }

  /**
   * La planilla de equipo (SQUAD_LIST) es la fuente autoritativa del dorsal:
   * si otro jugador del equipo lo tenía (p. ej. intercambio de números entre
   * temporadas), lo pierde para que la importación no choque con el índice único.
   */
  private async claimSquadShirtNumber(
    teamId?: string | null,
    shirtNumber?: number | null,
    playerId?: string,
  ): Promise<void> {
    if (!teamId || shirtNumber === null || shirtNumber === undefined) return;
    const released = await releaseShirtNumber(this.playerRepo, teamId, shirtNumber, playerId);
    if (released > 0) {
      this.logger.warn(
        `SQUAD_LIST: dorsal ${shirtNumber} reasignado en el equipo ${teamId}; ` +
          `${released} jugador(es) quedaron sin dorsal`,
      );
    }
  }

  /**
   * Dorsal para un jugador nuevo creado desde un CV: si ya está ocupado en el
   * club, se crea sin dorsal en lugar de hacer fallar la ingesta.
   */
  private async cvShirtNumber(teamId?: string, shirtNumber?: number): Promise<number | undefined> {
    if (await findShirtNumberHolder(this.playerRepo, teamId, shirtNumber)) {
      this.logger.warn(
        `PLAYER_CV: dorsal ${shirtNumber} ya ocupado en el club ${teamId}; se crea sin dorsal`,
      );
      return undefined;
    }
    return shirtNumber;
  }

  private isUuid(value?: string): value is string {
    return (
      typeof value === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    );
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

    await this.persistPlayerAttributes(playerId, data);
  }

  /**
   * Persists player attributes (opt-in). Each attribute is find-or-created in
   * the `player_attribute` catalog by `code`, then a score row is linked to the
   * player. TECHNICAL attributes carry a numeric scoreValue; FITNESS/PSYCHE/
   * QUALITY attributes are flags (scoreValue null).
   */
  private async persistPlayerAttributes(playerId: string, data: Record<string, any>) {
    const attributes = Array.isArray(data.attributes) ? data.attributes : [];
    if (attributes.length === 0) return;

    const scoreRows: Partial<PlayerAttributeScoreOrmEntity>[] = [];

    for (const a of attributes) {
      const code = this.attributeCode(a.code ?? a.displayName);
      if (!code) continue;

      const displayName = this.asString(a.displayName) ?? code;
      const category = this.attributeCategory(a.category);

      const attribute = await this.findOrCreateAttribute(code, displayName, category);
      scoreRows.push({
        playerId,
        attributeId: attribute.id,
        scoreValue: this.asNumber(a.scoreValue),
      });
    }

    if (scoreRows.length > 0) {
      await this.attributeScoreRepo.save(scoreRows);
      this.logger.log(`Persisted ${scoreRows.length} attributes for player ${playerId}`);
    }
  }

  /** Find-or-create a catalog attribute by its unique code. */
  private async findOrCreateAttribute(
    code: string,
    displayName: string,
    category: string,
  ): Promise<PlayerAttributeOrmEntity> {
    const existing = await this.attributeRepo.findOne({ where: { code } });
    if (existing) return existing;
    return this.attributeRepo.save(
      this.attributeRepo.create({ code, displayName, category, isActive: true }),
    );
  }

  /** Normalizes an attribute label into an UPPER_SNAKE_CASE code. */
  private attributeCode(value: unknown): string | undefined {
    const raw = this.asString(value);
    if (!raw) return undefined;
    const code = raw
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return code || undefined;
  }

  private attributeCategory(value: unknown): string {
    const c = (this.asString(value) || '').toUpperCase();
    if (c === 'TECHNICAL' || c === 'FITNESS' || c === 'PSYCHE' || c === 'QUALITY') return c;
    return 'QUALITY';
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
    // A SQUAD_LIST is a single team's roster: { teamName, coach, players[] }.
    // The team is resolved by the front into references.teamId.
    const teamId = this.isUuid(references.teamId)
      ? references.teamId
      : this.resolveClubId(references);
    const players = Array.isArray(data.players) ? data.players : [];

    let created = 0;
    let reused = 0;

    for (const p of players) {
      const { firstName, lastName } = this.splitName(this.asString(p.name));
      if (!lastName && !firstName) continue;

      const position = this.squadPosition(p);
      const shirtNumber = this.asNumber(p.shirtNumber);

      const byDocument = this.currentDocumentId
        ? await this.playerRepo.findOne({
            where: { sourceDocumentId: this.currentDocumentId, firstName, lastName },
          })
        : null;
      const existing =
        byDocument ?? (await this.playerRepo.findOne({ where: { firstName, lastName } }));
      if (existing) {
        // Update instead of skipping: keep club/number/position in sync with
        // the latest team sheet. Only overwrite with values we actually have.
        const patch: Partial<PlayerOrmEntity> = {};
        if (teamId) patch.teamId = teamId;
        if (shirtNumber !== undefined) patch.shirtNumber = shirtNumber;
        if (position) patch.position = position;
        if (Object.keys(patch).length > 0) {
          const targetTeam = patch.teamId ?? existing.teamId;
          if (shirtNumber !== undefined) {
            // La planilla indica el dorsal: lo reclama en el equipo.
            await this.claimSquadShirtNumber(targetTeam, shirtNumber, existing.id);
          } else if (
            targetTeam !== existing.teamId &&
            (await findShirtNumberHolder(
              this.playerRepo,
              targetTeam,
              existing.shirtNumber,
              existing.id,
            ))
          ) {
            // Cambia de equipo sin dorsal en la planilla y el suyo está ocupado.
            patch.shirtNumber = null as unknown as number;
          }
          await this.playerRepo.update({ id: existing.id }, patch);
        }
        reused++;
        continue;
      }

      const input: CreatePlayerInput = {
        firstName,
        lastName: lastName || 'Unknown',
        dateOfBirth: this.toIsoDate(p.dateOfBirth),
        nationality: this.nationality(p.nationality),
        position: position ?? 'DEFENDER',
        teamId,
        shirtNumber,
      };
      await this.claimSquadShirtNumber(teamId, shirtNumber);
      const player = await this.commandBus.execute(new CreatePlayerCommand(input));
      if (this.currentDocumentId) {
        await this.playerRepo.update(
          { id: player.id },
          { sourceDocumentId: this.currentDocumentId },
        );
      }
      created++;
    }

    // Persist the team's head coach (existing coach entity, find-or-create).
    await this.persistSquadCoach(this.asString(data.coach), teamId);

    this.logger.log(`SQUAD_LIST: created ${created} PLAYER(s), reused ${reused} existing`);
  }

  /**
   * Resolves a squad player's position. Prefers the explicit POS/goalkeeper
   * info from the sheet; returns undefined when the sheet only has T/R roles
   * (so the caller keeps the existing value on reuse, or defaults on create).
   */
  private squadPosition(p: Record<string, any>): PlayerRole | undefined {
    if (p.isGoalkeeper === true) return 'GOALKEEPER';
    const pos = this.asString(p.position);
    if (pos) {
      const r = pos.toUpperCase();
      if (r === 'GOALKEEPER' || r === 'GK') return 'GOALKEEPER';
      if (r === 'DEFENDER' || r === 'DF') return 'DEFENDER';
      if (r === 'MIDFIELDER' || r === 'MF') return 'MIDFIELDER';
      if (r === 'FORWARD' || r === 'FW') return 'FORWARD';
      return this.playerRole(pos);
    }
    return undefined;
  }

  /**
   * Persists the team's head coach from a squad sheet via the existing coach
   * entity. Find-or-create by name; obligatory coach fields not present on a
   * squad sheet are filled with sane defaults (same approach as upsertCoach).
   */
  private async persistSquadCoach(coachName?: string, teamId?: string): Promise<void> {
    const { firstName, lastName } = this.splitName(coachName);
    if (!lastName && !firstName) return;

    const existing = await this.coachRepo.findOne({ where: { firstName, lastName } });
    if (existing) {
      if (teamId && existing.currentTeamId !== teamId) {
        await this.coachRepo.update({ id: existing.id }, { currentTeamId: teamId });
      }
      this.logger.log(`SQUAD_LIST: reused coach ${existing.id} (${firstName} ${lastName})`);
      return;
    }

    const input: CreateCoachInput = {
      firstName: firstName || 'Unknown',
      lastName: lastName || 'Unknown',
      dateOfBirth: this.toIsoDate(undefined),
      nationality: this.nationality(undefined),
      languages: [],
      licenseType: 'UNKNOWN',
      currentTeamId: teamId,
    };
    const entity = await this.commandBus.execute(new CreateCoachCommand(input));
    this.logger.log(`SQUAD_LIST: created coach ${entity.id} (${firstName} ${lastName})`);
  }

  private async upsertCoach(data: Record<string, any>, references: Record<string, string>) {
    const firstName = this.asString(data.firstName) ?? this.asString(data.name) ?? 'Unknown';
    const lastName = this.asString(data.lastName) ?? 'Unknown';

    if (references.coachId) {
      this.logger.log(`Reusing existing coach ${references.coachId} (COACH_PROFILE)`);
      return references.coachId;
    }

    const byDocument = this.currentDocumentId
      ? await this.coachRepo.findOne({
          where: { sourceDocumentId: this.currentDocumentId, firstName, lastName },
        })
      : null;
    const existing =
      byDocument ??
      (await this.coachRepo.findOne({
        where: { firstName, lastName },
      }));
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
    if (this.currentDocumentId) {
      await this.coachRepo.update({ id: entity.id }, { sourceDocumentId: this.currentDocumentId });
    }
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

    const byDocument = this.currentDocumentId
      ? await this.refereeRepo.findOne({
          where: { sourceDocumentId: this.currentDocumentId, firstName, lastName },
        })
      : null;
    const existing =
      byDocument ??
      (await this.refereeRepo.findOne({
        where: { firstName, lastName },
      }));
    if (existing) {
      this.logger.log(`Reusing existing referee ${existing.id} found by name`);
      return existing.id;
    }

    // federationId is optional now (CAF/FIFA referees may have no single national
    // federation); when present it links the referee to its geography federation.
    const federationId = references.federationId || references.federation || undefined;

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
    if (this.currentDocumentId) {
      await this.refereeRepo.update(
        { id: entity.id },
        { sourceDocumentId: this.currentDocumentId },
      );
    }
    this.logger.log(`Created referee ${entity.id} from REFEREE_PROFILE`);
    return entity.id;
  }

  /**
   * Bulk-creates referees from an approved REFEREE_LIST (roster / register of
   * officials, e.g. a FIFA/CAF new-referees list or a federation seminar list).
   *
   * Expected resolvedReferences:
   * Each referee's federation is OPTIONAL and taken per-row from its own
   * `federationId` (the frontend sets it per referee during review, or leaves it
   * out). When absent, the referee is still created with its nationality (from
   * the country column) and no federation; it can be linked later.
   *
   * Each person is find-or-created by name (idempotent re-approval). badgeType is
   * derived from the FIFA flag; nationality from the country column when present.
   */
  private async createRefereeList(data: Record<string, any>, references: Record<string, string>) {
    const referees: any[] = Array.isArray(data.referees) ? data.referees : [];
    if (referees.length === 0) {
      this.logger.warn('REFEREE_LIST approved with no referees; nothing to create');
      return;
    }

    let created = 0;
    let reused = 0;

    for (const r of referees) {
      // Prefer explicit first/last; fall back to splitting the full name.
      let firstName = this.asString(r.firstName);
      let lastName = this.asString(r.lastName);
      if (!lastName) {
        const split = this.splitName(this.asString(r.fullName) ?? this.asString(r.name));
        firstName = firstName ?? split.firstName;
        lastName = split.lastName;
      }
      if (!lastName) continue; // can't create a referee without at least a surname

      const existing = await this.refereeRepo.findOne({
        where: { firstName: firstName ?? '', lastName },
      });
      if (existing) {
        reused++;
        continue;
      }

      const isFifa = r.isFifaBadge === true;
      const input: CreateRefereeInput = {
        // Per-referee federation (optional). The frontend sets it per row during
        // review; left undefined when the referee has no linked federation.
        federationId: this.asString(r.federationId),
        firstName: firstName ?? '',
        lastName,
        dateOfBirth: '2000-01-01',
        badgeType: isFifa ? 'FIFA' : 'NATIONAL_A',
        nationality: this.nationality(this.countryToIso(this.asString(r.country))),
        city: '',
        isFifaBadge: isFifa,
        refereeDivision: 1,
      };
      await this.commandBus.execute(new CreateRefereeCommand(input));
      created++;
    }

    this.logger.log(
      `REFEREE_LIST: created ${created} referee(s), reused ${reused} existing by name`,
    );
  }

  /**
   * Creates referee performance evaluations from an approved REFEREE_EVALUATION
   * (an assessor report, "Rapport de l'évaluateur d'arbitre"). The document
   * rates several officials (referee, assistants, fourth official); each becomes
   * one RefereeEvaluation (CONFIDENTIAL).
   *
   * Scores: assessor reports usually give ONE final score per official (0-10)
   * plus qualitative text. We map that final score to the four 0-10 competency
   * fields (gameControl/ruleApplication/positioning/communication) unless the
   * document provides explicit per-area numbers; the handler recomputes
   * overallScore as their average. Qualitative comments go to reportNotes.
   *
   * Expected resolvedReferences:
   *   - matchId (optional) — the evaluated match (cross-service UUID).
   *   - evaluatorId (optional) — the assessor/commissioner user UUID.
   *   - refereeMap (optional JSON string: { "OFFICIAL NAME": "referee-uuid" }).
   * An official is skipped if its refereeId can't be resolved (by map or name),
   * since referee_id is a required FK on the evaluation.
   */
  private async createRefereeEvaluations(
    data: Record<string, any>,
    references: Record<string, string>,
  ) {
    const officials: any[] = Array.isArray(data.officials) ? data.officials : [];
    if (officials.length === 0) {
      this.logger.warn('REFEREE_EVALUATION approved with no officials; nothing to create');
      return;
    }

    const refereeMap = this.parseMap(references.refereeMap);
    const matchId = references.matchId || undefined;
    const evaluatorId = references.evaluatorId || undefined;

    let created = 0;
    let skipped = 0;

    for (const o of officials) {
      const name = this.asString(o.name);
      if (!name) {
        skipped++;
        continue;
      }

      const refereeId = await this.resolveRefereeId(refereeMap, name);
      if (!refereeId) {
        this.logger.warn(`Skipping evaluation for "${name}": unresolved refereeId`);
        skipped++;
        continue;
      }

      // Final score (0-10) drives the four competency scores unless explicit
      // per-area numbers are present. Clamp to the 0-10 integer range.
      const finalScore = this.asNumber(o.finalScore);
      const base = finalScore != null ? this.clampScore(finalScore) : 0;

      const input: CreateRefereeEvaluationInput = {
        refereeId,
        matchId,
        evaluatorId,
        gameControl: this.clampScore(this.asNumber(o.gameControl) ?? base),
        ruleApplication: this.clampScore(this.asNumber(o.ruleApplication) ?? base),
        positioning: this.clampScore(this.asNumber(o.positioning) ?? base),
        communication: this.clampScore(this.asNumber(o.communication) ?? base),
        physicalCondition: this.asNumber(o.physicalCondition),
        reportNotes: this.asString(o.notes),
      };

      await this.commandBus.execute(new CreateRefereeEvaluationCommand(input));
      created++;
    }

    this.logger.log(
      `REFEREE_EVALUATION: created ${created} evaluation(s), skipped ${skipped} (unresolved/invalid)`,
    );
  }

  /** Resolve a referee id by map (exact/case-insensitive) then by name lookup. */
  private async resolveRefereeId(
    map: Record<string, string>,
    name: string,
  ): Promise<string | undefined> {
    if (map[name]) return map[name];
    const ciKey = Object.keys(map).find((k) => k.toLowerCase() === name.toLowerCase());
    if (ciKey) return map[ciKey];

    const { firstName, lastName } = this.splitName(name);
    const existing = await this.refereeRepo.findOne({ where: { firstName, lastName } });
    return existing?.id;
  }

  /** Rounds and clamps a score into the 0-10 integer range expected by the input. */
  private clampScore(value: number): number {
    const n = Math.round(value);
    if (n < 0) return 0;
    if (n > 10) return 10;
    return n;
  }

  /** Parse a JSON string map (name → uuid); tolerant of already-object input. */
  private parseMap(raw?: string): Record<string, string> {
    if (!raw) return {};
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  /** Maps a written country name (FR/EN/PT) to a 3-letter ISO code when known. */
  private countryToIso(country?: string): string | undefined {
    if (!country) return undefined;
    const c = country
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    const map: Record<string, string> = {
      cameroun: 'CMR',
      cameroon: 'CMR',
      'cote divoire': 'CIV',
      "cote d'ivoire": 'CIV',
      'ivory coast': 'CIV',
      madagascar: 'MDG',
      mali: 'MLI',
      maroc: 'MAR',
      morocco: 'MAR',
      'rd congo': 'COD',
      rdc: 'COD',
      congo: 'COG',
      senegal: 'SEN',
      tchad: 'TCD',
      chad: 'TCD',
      togo: 'TGO',
      tunisie: 'TUN',
      tunisia: 'TUN',
      algerie: 'DZA',
      algeria: 'DZA',
      gabon: 'GAB',
      mauritanie: 'MRT',
      mauritania: 'MRT',
      benin: 'BEN',
      burundi: 'BDI',
      // "CAF" in the PAYS column means the confederation itself (CAF staff:
      // football technology / refereeing dept), not a country. Mark it as 'CAF'
      // so these are distinguishable from national referees. NOTE: this reuses
      // the ISO-3 code of the Central African Republic, which the FAS data model
      // treats as the confederation marker in referee lists.
      caf: 'CAF',
      comores: 'COM',
      comoros: 'COM',
      djibouti: 'DJI',
      niger: 'NER',
      guinee: 'GIN',
      guinea: 'GIN',
      'burkina faso': 'BFA',
      'equatorial guinea': 'GNQ',
      'guinee equatoriale': 'GNQ',
      nigeria: 'NGA',
      ghana: 'GHA',
      rwanda: 'RWA',
      mozambique: 'MOZ',
      kenya: 'KEN',
      egypt: 'EGY',
      egypte: 'EGY',
    };
    return map[c];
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
