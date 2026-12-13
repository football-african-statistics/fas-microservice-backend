import { Resolver, Subscription, Query, Args, ID, Context } from '@nestjs/graphql';
import { Inject, Logger } from '@nestjs/common';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { assertAdmin, assertCurrentAdmin, guardAsyncIterator, WsContext } from '../auth/ws-auth';
import { AuthoritativeAccessService } from '@fas/shared';
import { SUBSCRIPTION_EVENTS } from './constants/events';
import { IngestionDocumentProgress } from './types/ingestion-document-progress.type';

@Resolver(() => IngestionDocumentProgress)
export class IngestionResolver {
  private readonly logger = new Logger(IngestionResolver.name);

  constructor(
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
    private readonly access: AuthoritativeAccessService,
  ) {}

  @Query(() => String)
  async health(): Promise<string> {
    return 'ok';
  }

  @Subscription(() => IngestionDocumentProgress, {
    name: 'ingestionDocumentProgress',
    filter: (payload: any, variables: { documentId: string }) =>
      payload.ingestionDocumentProgress.documentId === variables.documentId,
  })
  ingestionDocumentProgress(
    @Args('documentId', { type: () => ID }) documentId: string,
    @Context() ctx: WsContext,
  ) {
    // Mismos roles que las queries de ingesta (ingestionDocument/ingestionDocuments).
    assertAdmin(ctx, 'ingestionDocumentProgress');
    this.logger.log(`Subscription started for document ${documentId} by ${ctx.user?.email}`);
    return guardAsyncIterator(this.pubSub.asyncIterator(SUBSCRIPTION_EVENTS.documentProgress), () =>
      assertCurrentAdmin(this.access, ctx, 'ingestionDocumentProgress'),
    );
  }
}
