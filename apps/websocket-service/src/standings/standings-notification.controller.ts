import { Controller, Inject, Logger } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { STANDINGS_EVENTS } from './constants/events';
import { StandingsUpdatedResponse } from './interfaces/standings-updated-response.interface';

export interface StandingsUpdatedRequest {
  stageId: string;
  competitionId?: string;
  seasonId?: string;
}

@Controller()
export class StandingsNotificationController {
  private readonly logger = new Logger(StandingsNotificationController.name);

  constructor(@Inject(PUB_SUB) private readonly pubSub: RedisPubSub) {}

  @GrpcMethod('StandingsNotification', 'NotifyStandingsUpdated')
  async notifyStandingsUpdated(data: StandingsUpdatedRequest): Promise<StandingsUpdatedResponse> {
    try {
      this.logger.log(`Standings updated notification: stage ${data.stageId}`);

      await this.pubSub.publish(STANDINGS_EVENTS.standingsUpdated, {
        standingsUpdated: {
          stageId: data.stageId,
          competitionId: data.competitionId || undefined,
          seasonId: data.seasonId || undefined,
          updatedAt: new Date().toISOString(),
        },
      });

      return { success: true };
    } catch (error: any) {
      this.logger.error(`Error in notifyStandingsUpdated: ${error.message}`, error.stack);
      return { success: false };
    }
  }
}
