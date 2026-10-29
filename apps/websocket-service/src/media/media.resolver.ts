import { Resolver, Subscription, Args, ID } from '@nestjs/graphql';
import { Inject, Logger } from '@nestjs/common';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { MEDIA_SUBSCRIPTION_EVENTS } from './constants/events';
import { MediaStatusUpdate } from './types/media-status-update.type';

@Resolver(() => MediaStatusUpdate)
export class MediaResolver {
  private readonly logger = new Logger(MediaResolver.name);

  constructor(@Inject(PUB_SUB) private readonly pubSub: RedisPubSub) {}

  /**
   * Cambios de estado de los media assets de una entidad (ownerType+ownerId).
   * El filtro por owner sustituye a las "rooms": cada cliente solo recibe los
   * eventos de la entidad que está viendo. Si no se pasa ownerId, recibe todos
   * (útil para el panel admin que lista todo lo subido).
   */
  @Subscription(() => MediaStatusUpdate, {
    name: 'mediaStatusUpdate',
    filter: (payload: any, variables: { ownerType?: string; ownerId?: string }) => {
      const ev = payload.mediaStatusUpdate;
      if (!variables.ownerId) return true; // suscripción global (admin)
      return ev.ownerType === variables.ownerType && ev.ownerId === variables.ownerId;
    },
  })
  mediaStatusUpdate(
    @Args('ownerType', { type: () => String, nullable: true }) ownerType?: string,
    @Args('ownerId', { type: () => ID, nullable: true }) ownerId?: string,
  ) {
    this.logger.log(`Media subscription started (owner=${ownerType ?? '*'}/${ownerId ?? '*'})`);
    return this.pubSub.asyncIterator(MEDIA_SUBSCRIPTION_EVENTS.mediaStatus);
  }
}
