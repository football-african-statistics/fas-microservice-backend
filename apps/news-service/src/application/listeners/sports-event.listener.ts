import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  EventBusService,
  EVENTS,
  DomainEvent,
  MatchFinishedPayload,
  GoalScoredPayload,
} from '@fas/shared';
import { CreateAutoNewsCommand } from '@application/commands/news/create-auto-news.command';

/**
 * Listens for sports domain events published by competitions-service and
 * auto-drafts news articles from them. Every generated article is created as a
 * DRAFT and must be reviewed and published by an editor (admin approval flow).
 *
 * Mirrors the imperative subscribe pattern used by teams-service's
 * IngestionEventListener. Handlers never throw: a failure to draft one article
 * must not disrupt the event stream.
 */
@Injectable()
export class SportsEventListener implements OnModuleInit {
  private readonly logger = new Logger(SportsEventListener.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly commandBus: CommandBus,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(EVENTS.MATCH_FINISHED, (e) => this.onMatchFinished(e));
    this.eventBus.subscribe(EVENTS.GOAL_SCORED, (e) => this.onGoalScored(e));
    this.logger.log(`Listening for ${EVENTS.MATCH_FINISHED} and ${EVENTS.GOAL_SCORED} events`);
  }

  private async onMatchFinished(event: DomainEvent) {
    try {
      const p = event.payload as unknown as MatchFinishedPayload;
      const home = p.homeTeamName ?? 'Local';
      const away = p.awayTeamName ?? 'Visitante';
      const title =
        p.homeTeamName && p.awayTeamName
          ? `${home} ${p.homeScore}-${p.awayScore} ${away}`
          : `Final del partido: ${p.homeScore}-${p.awayScore}`;
      const body =
        `El partido ha finalizado con un marcador de ${p.homeScore}-${p.awayScore}. ` +
        `Resumen y estadísticas completas disponibles en la ficha del encuentro.`;

      await this.commandBus.execute(
        new CreateAutoNewsCommand({
          title,
          body,
          summary: `Resultado final: ${p.homeScore}-${p.awayScore}`,
          category: 'RESULTS',
          relatedEntityType: 'MATCH',
          relatedEntityId: p.matchId,
        }),
      );
    } catch (err: any) {
      this.logger.error(`Failed to auto-draft match-finished news: ${err.message}`);
    }
  }

  private async onGoalScored(event: DomainEvent) {
    try {
      const p = event.payload as unknown as GoalScoredPayload;
      // Only draft a scorer article when we know who scored.
      if (!p.playerId) return;

      const minute = p.addedTime ? `${p.minute}+${p.addedTime}'` : `${p.minute}'`;
      const title = `Gol en el minuto ${minute}`;
      const body =
        `Se ha marcado un gol en el minuto ${minute}. ` +
        `Consulta la ficha del jugador y del partido para más detalles.`;

      await this.commandBus.execute(
        new CreateAutoNewsCommand({
          title,
          body,
          summary: `Gol al ${minute}`,
          category: 'STATISTICS',
          relatedEntityType: 'PLAYER',
          relatedEntityId: p.playerId,
        }),
      );
    } catch (err: any) {
      this.logger.error(`Failed to auto-draft goal news: ${err.message}`);
    }
  }
}
