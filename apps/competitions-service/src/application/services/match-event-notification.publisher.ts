import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService, EVENTS, GoalScoredPayload } from '@fas/shared';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';

export type MatchEventNotificationKind = 'created' | 'corrected' | 'cancelled';
/** Events that change the score and should trigger goal notifications. */
export const GOAL_EVENT_TYPES = new Set(['GOAL', 'PENALTY', 'OWN_GOAL']);
export type MatchResultNotificationKind = 'created' | 'corrected' | 'cancelled';

/**
 * Builds and publishes goal notifications for both manual edits and ingestion
 * events. The notification id is stable for a given match event, so edits
 * update the existing in-app notification instead of creating a duplicate.
 */
@Injectable()
export class MatchEventNotificationPublisher {
  constructor(
    private readonly eventBus: EventBusService,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
  ) {}

  eventIdFor(event: Partial<MatchEventOrmEntity>): string {
    if (event.sourceDocumentId) {
      const key =
        event.sourceEventKey ??
        `${event.matchId}:${event.teamId}:${event.playerId ?? 'unknown'}:${event.minute}:${event.addedTime ?? 0}`;
      return `goal:${event.sourceDocumentId}:${key}`;
    }
    return `goal:${event.id}`;
  }

  async publishGoal(event: MatchEventOrmEntity, kind: MatchEventNotificationKind): Promise<void> {
    if (!GOAL_EVENT_TYPES.has(event.eventType ?? '') && kind !== 'cancelled') return;
    const context = await this.context(event.matchId);
    const title =
      kind === 'created' ? 'Goal' : kind === 'corrected' ? 'Goal corrected' : 'Goal cancelled';
    const payload: GoalScoredPayload = {
      eventId: this.eventIdFor(event),
      matchId: event.matchId,
      teamId: event.teamId,
      playerId: event.playerId,
      secondaryPlayerId: event.secondaryPlayerId,
      minute: event.minute,
      addedTime: event.addedTime,
      competitionId: context.competitionId,
      competitionName: context.competitionName,
      stageId: context.stageId,
      notificationTitle: title,
      notificationBody:
        kind === 'cancelled'
          ? `Goal cancelled${context.competitionName ? ` · ${context.competitionName}` : ''}`
          : undefined,
    };

    const type =
      kind === 'created'
        ? EVENTS.GOAL_SCORED
        : kind === 'corrected'
          ? EVENTS.GOAL_CORRECTED
          : EVENTS.GOAL_CANCELLED;
    await this.eventBus.publish(
      type,
      payload as unknown as Record<string, unknown>,
      'competitions-service',
    );
  }

  /** Publishes final-result notifications, including corrections/cancellations. */
  async publishResult(match: MatchOrmEntity, kind: MatchResultNotificationKind): Promise<void> {
    const context = await this.context(match.id);
    const type =
      kind === 'created'
        ? EVENTS.MATCH_FINISHED
        : kind === 'corrected'
          ? EVENTS.MATCH_RESULT_CORRECTED
          : EVENTS.MATCH_RESULT_CANCELLED;
    const payload = {
      eventId: `result:${match.id}`,
      matchId: match.id,
      stageId: context.stageId,
      competitionId: context.competitionId,
      competitionName: context.competitionName,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeScore: match.homeScore ?? 0,
      awayScore: match.awayScore ?? 0,
      notificationTitle:
        kind === 'created'
          ? 'Full time'
          : kind === 'corrected'
            ? 'Result corrected'
            : 'Result cancelled',
      notificationBody:
        kind === 'cancelled'
          ? `Result cancelled${context.competitionName ? ` · ${context.competitionName}` : ''}`
          : `${kind === 'corrected' ? 'Result corrected' : 'Full time'}${
              context.competitionName ? ` · ${context.competitionName}` : ''
            } · ${match.homeScore ?? 0}-${match.awayScore ?? 0}`,
    };
    await this.eventBus.publish(
      type,
      payload as unknown as Record<string, unknown>,
      'competitions-service',
    );
  }

  private async context(matchId: string): Promise<{
    stageId?: string;
    competitionId?: string;
    competitionName?: string;
  }> {
    const match = await this.matchRepo.findOne({ where: { id: matchId } });
    const fixture = match
      ? await this.fixtureRepo.findOne({ where: { id: match.fixtureId } })
      : null;
    const stage = fixture
      ? await this.stageRepo.findOne({
          where: { id: fixture.stageId },
          relations: ['competition'],
        })
      : null;
    return {
      stageId: fixture?.stageId,
      competitionId: stage?.competitionId,
      competitionName: stage?.competition?.name,
    };
  }
}
