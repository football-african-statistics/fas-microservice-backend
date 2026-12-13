import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import {
  argString,
  EditorialScopeRegistry,
  EditorialScopeResolver,
  ResolvedResourceScope,
} from '@fas/shared';
import { CompetitionOrmEntity } from '../persistence/postgres/entities/competition.orm-entity';
import { StageOrmEntity } from '../persistence/postgres/entities/stage.orm-entity';
import { FixtureOrmEntity } from '../persistence/postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '../persistence/postgres/entities/match.orm-entity';
import { MatchEventOrmEntity } from '../persistence/postgres/entities/match-event.orm-entity';
import { MatchLineupOrmEntity } from '../persistence/postgres/entities/match-lineup.orm-entity';
import { MatchRefereeAssignmentOrmEntity } from '../persistence/postgres/entities/match-referee-assignment.orm-entity';
import { PlayerMatchStatisticOrmEntity } from '../persistence/postgres/entities/player-match-statistic.orm-entity';
import { TeamMatchStatisticOrmEntity } from '../persistence/postgres/entities/team-match-statistic.orm-entity';

const OPERATIONS = new Set([
  'competitionCreate',
  'competitionUpdate',
  'competitionDelete',
  'stageCreate',
  'stageUpdate',
  'stageDelete',
  'fixtureCreate',
  'fixtureUpdate',
  'fixtureDelete',
  'matchCreate',
  'matchUpdate',
  'matchDelete',
  'matchEventCreate',
  'matchEventUpdate',
  'matchEventDelete',
  'matchLineupCreate',
  'matchLineupUpdate',
  'matchLineupDelete',
  'competitionStatsRecalculate',
  'teamMatchStatisticUpsert',
  'playerMatchStatisticUpsert',
  'leagueScheduleGenerate',
  'cupBracketGenerate',
  'hybridGroupsGenerate',
  'hybridKnockoutGenerate',
  'refereeAssign',
  'refereeCrewPublish',
  'refereeAssignmentRemove',
]);

/** Resolves competition scope from persisted competition/match entities. */
@Injectable()
export class CompetitionsScopeResolver implements EditorialScopeResolver, OnModuleInit {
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
    const inputCompetitionId = argString(args, 'competitionId');

    switch (resource) {
      case 'competitionCreate':
        // No competition exists yet; a client-supplied country cannot prove
        // editorial scope, so creation is reserved to global admins/operators.
        return null;
      case 'competitionUpdate': {
        const base = await this.competitionScope(id, 'competition', id);
        const newCountry = argString(args, 'countryCode');
        if (base && newCountry && newCountry.toUpperCase() !== base.countryCode) {
          const target = this.scopeFromCountryCode(newCountry, 'competition', id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      case 'competitionDelete':
        return this.competitionScope(id, 'competition', id);

      case 'stageCreate':
        return this.competitionScope(inputCompetitionId, 'stage');
      case 'stageUpdate':
      case 'stageDelete': {
        const base = await this.stageScope(id, 'stage', id);
        if (base && inputCompetitionId && inputCompetitionId !== base.competitionId) {
          const target = await this.competitionScope(inputCompetitionId, 'stage', id);
          return target ? { ...base, additional: [target] } : null;
        }
        return base;
      }

      case 'fixtureCreate':
        return this.stageScope(argString(args, 'stageId'), 'fixture');
      case 'fixtureUpdate':
      case 'fixtureDelete': {
        const base = await this.fixtureScope(id, 'fixture', id);
        const newStageId = argString(args, 'stageId');
        if (base && newStageId) {
          const target = await this.stageScope(newStageId, 'fixture', id);
          if (target && target.competitionId !== base.competitionId) {
            return { ...base, additional: [target] };
          }
        }
        return base;
      }

      case 'matchCreate':
        return this.fixtureScope(argString(args, 'fixtureId'), 'match');
      case 'matchUpdate':
      case 'matchDelete': {
        const base = await this.matchScope(id, 'match', id);
        const newFixtureId = argString(args, 'fixtureId');
        if (base && newFixtureId) {
          const target = await this.fixtureScope(newFixtureId, 'match', id);
          if (target && target.competitionId !== base.competitionId) {
            return { ...base, additional: [target] };
          }
        }
        return base;
      }

      case 'matchEventCreate':
      case 'matchLineupCreate':
        return this.matchScope(
          argString(args, 'matchId'),
          resource === 'matchEventCreate' ? 'match_event' : 'match_lineup',
        );
      case 'matchEventUpdate':
      case 'matchEventDelete': {
        const base = await this.matchChildScope(MatchEventOrmEntity, id, 'match_event');
        const newMatchId = argString(args, 'matchId');
        if (base && newMatchId) {
          const target = await this.matchScope(newMatchId, 'match_event', id);
          if (target && target.competitionId !== base.competitionId) {
            return { ...base, additional: [target] };
          }
        }
        return base;
      }
      case 'matchLineupUpdate':
      case 'matchLineupDelete': {
        const base = await this.matchChildScope(MatchLineupOrmEntity, id, 'match_lineup');
        const newMatchId = argString(args, 'matchId');
        if (base && newMatchId) {
          const target = await this.matchScope(newMatchId, 'match_lineup', id);
          if (target && target.competitionId !== base.competitionId) {
            return { ...base, additional: [target] };
          }
        }
        return base;
      }

      case 'competitionStatsRecalculate':
        return this.competitionScope(argString(args, 'competitionId'), 'competition_stats');
      case 'teamMatchStatisticUpsert':
        return this.matchScope(argString(args, 'matchId'), 'team_match_statistic');
      case 'playerMatchStatisticUpsert':
        return this.matchScope(argString(args, 'matchId'), 'player_match_statistic');
      case 'leagueScheduleGenerate':
      case 'cupBracketGenerate':
        return this.stageScope(argString(args, 'stageId'), 'competition_generation');
      case 'hybridGroupsGenerate':
      case 'hybridKnockoutGenerate':
        return this.competitionScope(argString(args, 'competitionId'), 'competition_generation');
      case 'refereeAssign':
        return this.matchScope(argString(args, 'matchId'), 'referee_assignment');
      case 'refereeCrewPublish':
        return this.matchScope(argString(args, 'matchId'), 'referee_crew');
      case 'refereeAssignmentRemove': {
        const assignment = await this.repo(MatchRefereeAssignmentOrmEntity).findOne({
          where: { id },
        });
        return assignment
          ? this.matchScope(assignment.matchId, 'referee_assignment', assignment.id)
          : null;
      }
      default:
        return null;
    }
  }

  private repo<T extends object>(entity: new () => T): Repository<T> {
    return this.dataSource.getRepository(entity);
  }

  private scopeFromCountryCode(
    countryCode?: string,
    entityType?: string,
    entityId?: string,
  ): ResolvedResourceScope | null {
    if (!countryCode) return null;
    return { entityType, entityId, countryCode: countryCode.toUpperCase() };
  }

  private async competitionScope(
    competitionId?: string,
    entityType = 'competition',
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!competitionId) return null;
    const competition = await this.repo(CompetitionOrmEntity).findOne({
      where: { id: competitionId },
    });
    if (!competition) return null;
    return {
      entityType,
      entityId: entityId ?? competition.id,
      competitionId: competition.id,
      countryCode: competition.countryCode?.toUpperCase(),
    };
  }

  private async stageScope(
    stageId?: string,
    entityType = 'stage',
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!stageId) return null;
    const stage = await this.repo(StageOrmEntity).findOne({ where: { id: stageId } });
    if (!stage) return null;
    return this.competitionScope(stage.competitionId, entityType, entityId ?? stage.id);
  }

  private async fixtureScope(
    fixtureId?: string,
    entityType = 'fixture',
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!fixtureId) return null;
    const fixture = await this.repo(FixtureOrmEntity).findOne({ where: { id: fixtureId } });
    if (!fixture) return null;
    return this.stageScope(fixture.stageId, entityType, entityId ?? fixture.id);
  }

  private async matchScope(
    matchId?: string,
    entityType = 'match',
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!matchId) return null;
    const match = await this.repo(MatchOrmEntity).findOne({ where: { id: matchId } });
    if (!match) return null;
    return this.fixtureScope(match.fixtureId, entityType, entityId ?? match.id);
  }

  private async matchChildScope(
    entity: new () => MatchEventOrmEntity | MatchLineupOrmEntity,
    id?: string,
    entityType?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!id) return null;
    const child = await this.dataSource.getRepository(entity).findOne({ where: { id } as any });
    if (!child) return null;
    return this.matchScope(child.matchId, entityType, id);
  }
}
