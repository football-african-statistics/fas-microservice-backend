import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  argString,
  EditorialScopeRegistry,
  EditorialScopeResolver,
  ResolvedResourceScope,
} from '@fas/shared';
import { TeamOrmEntity } from '../persistence/postgres/entities/team.orm-entity';
import { PlayerOrmEntity } from '../persistence/postgres/entities/player.orm-entity';
import { CoachOrmEntity } from '../persistence/postgres/entities/coach.orm-entity';
import { CoachHistoryOrmEntity } from '../persistence/postgres/entities/coach-history.orm-entity';
import { CoachAttributeScoreOrmEntity } from '../persistence/postgres/entities/coach-attribute-score.orm-entity';
import { FeaturedTeamOrmEntity } from '../persistence/postgres/entities/featured-team.orm-entity';
import { RefereeOrmEntity } from '../persistence/postgres/entities/referee.orm-entity';
import { RefereeEvaluationOrmEntity } from '../persistence/postgres/entities/referee-evaluation.orm-entity';
import { SquadCallUpOrmEntity } from '../persistence/postgres/entities/squad-call-up.orm-entity';
import { SquadCallUpPlayerOrmEntity } from '../persistence/postgres/entities/squad-call-up-player.orm-entity';
import { AcademyOrmEntity } from '../persistence/postgres/entities/academy.orm-entity';

const OPERATIONS = new Set([
  'teamCreate',
  'teamUpdate',
  'teamDelete',
  'teamLinkUser',
  'playerCreate',
  'playerUpdate',
  'playerDelete',
  'playerLinkUser',
  'coachCreate',
  'coachUpdate',
  'coachDelete',
  'coachLinkUser',
  'coachAttributeScoreCreate',
  'coachAttributeScoreUpdate',
  'coachAttributeScoreDelete',
  'coachHistoryCreate',
  'coachHistoryUpdate',
  'coachHistoryDelete',
  'coachTacticalAttributeCreate',
  'coachTacticalAttributeUpdate',
  'coachTacticalAttributeDelete',
  'refereeCreate',
  'refereeUpdate',
  'refereeDelete',
  'refereeLinkUser',
  'refereeEvaluationCreate',
  'refereeEvaluationUpdate',
  'refereeEvaluationDelete',
  'squadCallUpCreate',
  'squadCallUpAddPlayer',
  'squadCallUpRemovePlayer',
  'squadCallUpPublish',
  'academyCreate',
  'academyUpdate',
  'academyDelete',
  'featuredTeamCreate',
  'featuredTeamUpdate',
  'featuredTeamDelete',
]);

/**
 * Resolves the country of teams-service resources. League scope is only
 * available for competitions-service resources: there is no authoritative
 * team→competition relation in this service, so league editors are denied.
 */
@Injectable()
export class TeamsScopeResolver implements EditorialScopeResolver, OnModuleInit {
  constructor(
    private readonly dataSource: DataSource,
    private readonly registry: EditorialScopeRegistry,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  supports(resource: string): boolean {
    return OPERATIONS.has(resource);
  }

  async resolve(
    resource: string,
    args: Record<string, unknown>,
  ): Promise<ResolvedResourceScope | null> {
    const id = argString(args, 'id');

    switch (resource) {
      case 'teamCreate':
        // A team does not exist yet and its federation belongs to
        // geography-service. A client-supplied country cannot prove scope, so
        // creation is reserved for global administrators/operators.
        return null;
      case 'teamUpdate':
      case 'teamDelete':
      case 'teamLinkUser': {
        const teamId = id ?? argString(args, 'teamId');
        const team = await this.repo(TeamOrmEntity).findOne({ where: { id: teamId } });
        if (!team) return null;
        const base = this.countryFromCode(team.countryCode, 'team', team.id);
        const newCountry = argString(args, 'countryCode');
        if (base && newCountry && newCountry.toUpperCase() !== base.countryCode) {
          const target = this.countryFromCode(newCountry, 'team', team.id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }

      case 'playerCreate':
        return this.teamCountry(argString(args, 'teamId'), 'player');
      case 'playerUpdate':
      case 'playerDelete':
      case 'playerLinkUser': {
        const playerId = id ?? argString(args, 'playerId');
        const player = await this.repo(PlayerOrmEntity).findOne({ where: { id: playerId } });
        if (!player) return null;
        const base = await this.playerScope(player);
        const newTeamId = argString(args, 'teamId');
        if (base && newTeamId && newTeamId !== player.teamId) {
          const target = await this.teamCountry(newTeamId, 'player', player.id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }

      case 'coachCreate':
        // No persisted team means no server-verifiable scope for an editor.
        return this.teamCountry(argString(args, 'currentTeamId'), 'coach');
      case 'coachUpdate':
      case 'coachDelete':
      case 'coachLinkUser': {
        const coachId = id ?? argString(args, 'coachId');
        const coach = await this.repo(CoachOrmEntity).findOne({ where: { id: coachId } });
        if (!coach) return null;
        const base = await this.teamCountry(coach.currentTeamId, 'coach', coach.id);
        const newTeamId = argString(args, 'currentTeamId');
        if (base && newTeamId && newTeamId !== coach.currentTeamId) {
          const target = await this.teamCountry(newTeamId, 'coach', coach.id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }

      case 'coachAttributeScoreCreate':
        return this.coachCountry(argString(args, 'coachId'), 'coach_attribute_score');
      case 'coachAttributeScoreUpdate':
      case 'coachAttributeScoreDelete': {
        const score = await this.repo(CoachAttributeScoreOrmEntity).findOne({ where: { id } });
        if (!score) return null;
        const base = await this.coachCountry(score.coachId, 'coach_attribute_score', score.id);
        const newCoachId = argString(args, 'coachId');
        if (base && newCoachId && newCoachId !== score.coachId) {
          const target = await this.coachCountry(newCoachId, 'coach_attribute_score', score.id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      case 'coachHistoryCreate': {
        // Derive country from the coach's current team; the countryCode input
        // is data, never authorization evidence.
        return this.coachCountry(argString(args, 'coachId'), 'coach_history');
      }
      case 'coachHistoryUpdate':
      case 'coachHistoryDelete': {
        const history = await this.repo(CoachHistoryOrmEntity).findOne({ where: { id } });
        if (!history) return null;
        const base = this.countryFromCode(history.countryCode, 'coach_history', history.id);
        const newCountry = argString(args, 'countryCode');
        if (base && newCountry && newCountry.toUpperCase() !== base.countryCode) {
          const target = this.countryFromCode(newCountry, 'coach_history', history.id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      case 'coachTacticalAttributeCreate':
      case 'coachTacticalAttributeUpdate':
      case 'coachTacticalAttributeDelete':
        // Global catalog: scoped editors cannot modify it.
        return null;

      case 'refereeCreate':
      case 'refereeUpdate':
      case 'refereeDelete':
      case 'refereeLinkUser':
      case 'refereeEvaluationCreate':
      case 'refereeEvaluationUpdate':
      case 'refereeEvaluationDelete':
        // Referees have no authoritative country mapping. Leave these to
        // ADMIN/OPERATOR until a federation→country mapping is curated.
        return null;

      case 'squadCallUpCreate':
        return this.teamCountry(argString(args, 'teamId'), 'squad_call_up');
      case 'squadCallUpAddPlayer': {
        const callUp = await this.repo(SquadCallUpOrmEntity).findOne({
          where: { id: argString(args, 'callUpId') },
        });
        return callUp ? this.teamCountry(callUp.teamId, 'squad_call_up', callUp.id) : null;
      }
      case 'squadCallUpRemovePlayer': {
        const row = await this.repo(SquadCallUpPlayerOrmEntity).findOne({
          where: { id: argString(args, 'callUpPlayerId') },
        });
        if (!row) return null;
        const callUp = await this.repo(SquadCallUpOrmEntity).findOne({
          where: { id: row.callUpId },
        });
        return callUp ? this.teamCountry(callUp.teamId, 'squad_call_up', callUp.id) : null;
      }
      case 'squadCallUpPublish': {
        const callUp = await this.repo(SquadCallUpOrmEntity).findOne({ where: { id } });
        return callUp ? this.teamCountry(callUp.teamId, 'squad_call_up', callUp.id) : null;
      }

      case 'academyCreate': {
        // An academy may be independent; only an existing senior team gives
        // us a server-verifiable country for scoped editors.
        const seniorTeamId = argString(args, 'seniorTeamId');
        if (seniorTeamId) return this.teamCountry(seniorTeamId, 'academy');
        return null;
      }
      case 'academyUpdate':
      case 'academyDelete': {
        const academy = await this.repo(AcademyOrmEntity).findOne({ where: { id } });
        if (!academy) return null;
        const base = this.countryFromCode(academy.countryCode, 'academy', academy.id);
        const newCountry = argString(args, 'countryCode');
        const newSeniorTeamId = argString(args, 'seniorTeamId');
        const targets: ResolvedResourceScope[] = [];
        if (newCountry && newCountry.toUpperCase() !== base?.countryCode) {
          const target = this.countryFromCode(newCountry, 'academy', academy.id);
          if (target) targets.push(target);
        }
        if (newSeniorTeamId && newSeniorTeamId !== academy.seniorTeamId) {
          const target = await this.teamCountry(newSeniorTeamId, 'academy', academy.id);
          if (target) targets.push(target);
        }
        if (base && targets.length > 0) return { ...base, additional: targets };
        return base;
      }

      case 'featuredTeamCreate':
        return this.teamCountry(argString(args, 'teamId'), 'featured_team');
      case 'featuredTeamUpdate':
      case 'featuredTeamDelete': {
        const featured = await this.repo(FeaturedTeamOrmEntity).findOne({ where: { id } });
        if (!featured) return null;
        const base = await this.teamCountry(featured.teamId, 'featured_team', featured.id);
        const newTeamId = argString(args, 'teamId');
        if (base && newTeamId && newTeamId !== featured.teamId) {
          const target = await this.teamCountry(newTeamId, 'featured_team', featured.id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      default:
        return null;
    }
  }

  private repo<T extends object>(entity: new () => T) {
    return this.dataSource.getRepository(entity);
  }

  private countryFromCode(
    countryCode?: string,
    entityType?: string,
    entityId?: string,
  ): ResolvedResourceScope | null {
    if (!countryCode) return null;
    return { entityType, entityId, countryCode: countryCode.toUpperCase() };
  }

  private async teamCountry(
    teamId?: string,
    entityType?: string,
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!teamId) return null;
    const team = await this.repo(TeamOrmEntity).findOne({ where: { id: teamId } });
    if (!team?.countryCode) return null;
    return this.countryFromCode(team.countryCode, entityType, entityId ?? team.id);
  }

  private async playerScope(player: PlayerOrmEntity): Promise<ResolvedResourceScope | null> {
    if (player.teamId) {
      const fromTeam = await this.teamCountry(player.teamId, 'player', player.id);
      if (fromTeam) return fromTeam;
    }
    return this.countryFromCode(player.countryCode, 'player', player.id);
  }

  private async coachCountry(
    coachId?: string,
    entityType?: string,
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!coachId) return null;
    const coach = await this.repo(CoachOrmEntity).findOne({ where: { id: coachId } });
    if (!coach) return null;
    return this.teamCountry(coach.currentTeamId, entityType, entityId ?? coach.id);
  }
}
