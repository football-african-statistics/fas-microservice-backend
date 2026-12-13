import { Resolver, Subscription, Args, ID } from '@nestjs/graphql';
import { Inject, Logger } from '@nestjs/common';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { STANDINGS_EVENTS } from './constants/events';
import { StandingsUpdated } from './types/standings-updated.type';

export const filterStandingsUpdated = (payload: any, variables: { stageId: string }): boolean =>
  payload?.standingsUpdated?.stageId === variables?.stageId;

@Resolver(() => StandingsUpdated)
export class StandingsResolver {
  private readonly logger = new Logger(StandingsResolver.name);

  constructor(@Inject(PUB_SUB) private readonly pubSub: RedisPubSub) {}

  @Subscription(() => StandingsUpdated, {
    name: 'standingsUpdated',
    description: 'Emitted when a stage standings table is recalculated',
    filter: filterStandingsUpdated,
  })
  standingsUpdated(@Args('stageId', { type: () => ID }) stageId: string) {
    this.logger.log(`Subscription started for standings of stage ${stageId}`);
    return this.pubSub.asyncIterator(STANDINGS_EVENTS.standingsUpdated);
  }
}
