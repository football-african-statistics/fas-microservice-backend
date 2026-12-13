import { Resolver, Subscription, Args, ID, Context } from '@nestjs/graphql';
import { Inject, Logger } from '@nestjs/common';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { MEDIA_SUBSCRIPTION_EVENTS } from './constants/events';
import { MediaStatusUpdate } from './types/media-status-update.type';
import {
  assertAdmin,
  assertCurrentAdmin,
  guardAsyncIterator,
  isAdmin,
  WsContext,
} from '../auth/ws-auth';
import { AuthoritativeAccessService } from '@fas/shared';

@Resolver(() => MediaStatusUpdate)
export class MediaResolver {
  private readonly logger = new Logger(MediaResolver.name);

  constructor(
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
    private readonly access: AuthoritativeAccessService,
  ) {}

  /**
   * Cambios de estado de los media assets de una entidad (ownerType+ownerId).
   * El filtro por owner sustituye a las "rooms": cada cliente solo recibe los
   * eventos de la entidad que está viendo.
   *
   * Autorización:
   * - Sin ownerId (stream global de todo lo subido) → solo SUPER_ADMIN / CLUB_ADMIN.
   * - Con ownerId → público (lo usa la galería de la ficha pública), pero los
   *   usuarios no-admin solo reciben eventos de assets APPROVED, para no exponer
   *   assets pendientes de moderación, infectados o rechazados.
   */
  @Subscription(() => MediaStatusUpdate, {
    name: 'mediaStatusUpdate',
    filter: (
      payload: { mediaStatusUpdate: { ownerType?: string; ownerId?: string; status?: string } },
      variables: { ownerType?: string; ownerId?: string },
      context: WsContext,
    ) => {
      const ev = payload.mediaStatusUpdate;
      const admin = isAdmin(context?.user);
      if (!admin && ev.status !== 'APPROVED') return false;
      if (!variables.ownerId) return admin; // stream global: solo admin
      return ev.ownerType === variables.ownerType && ev.ownerId === variables.ownerId;
    },
  })
  mediaStatusUpdate(
    @Context() ctx: WsContext,
    @Args('ownerType', { type: () => String, nullable: true }) ownerType?: string,
    @Args('ownerId', { type: () => ID, nullable: true }) ownerId?: string,
  ) {
    if (!ownerId) assertAdmin(ctx, 'mediaStatusUpdate sin ownerId');
    this.logger.log(
      `Media subscription started (owner=${ownerType ?? '*'}/${ownerId ?? '*'}, ` +
        `user=${ctx.user?.email ?? 'anonymous'})`,
    );
    const iterator = this.pubSub.asyncIterator(MEDIA_SUBSCRIPTION_EVENTS.mediaStatus);
    // The global stream requires admin at every event; public owner-scoped
    // streams are already filtered to APPROVED items only.
    if (!ownerId) {
      return guardAsyncIterator(iterator, () =>
        assertCurrentAdmin(this.access, ctx, 'mediaStatusUpdate sin ownerId'),
      );
    }
    return iterator;
  }
}
