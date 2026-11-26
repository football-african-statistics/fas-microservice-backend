export const EVENTS = {
  SUBSCRIPTION_ACTIVATED: 'subscription.activated',
  SUBSCRIPTION_EXPIRED: 'subscription.expired',
  SUBSCRIPTION_REFUNDED: 'subscription.refunded',
  INGESTION_APPROVED: 'ingestion.approved',
  INGESTION_ENTITY_CREATED: 'ingestion.entity-created',

  // Sports domain events (emitted by competitions-service) that other services
  // react to — e.g. news-service auto-drafts an article from them.
  MATCH_FINISHED: 'match.finished',
  GOAL_SCORED: 'goal.scored',
} as const;

/** Emitted when a match transitions to FINISHED. Ids are cross-service UUIDs. */
export interface MatchFinishedPayload {
  matchId: string;
  stageId: string;
  competitionId?: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  /** Optional human-readable names, when the emitter can resolve them. */
  homeTeamName?: string;
  awayTeamName?: string;
}

/** Emitted when a GOAL match event is recorded. Ids are cross-service UUIDs. */
export interface GoalScoredPayload {
  matchId: string;
  teamId: string;
  playerId?: string;
  secondaryPlayerId?: string;
  minute: number;
  addedTime?: number;
}

export interface IngestionApprovedPayload {
  documentId: string;
  documentType: string;
  extractedData: Record<string, any>;
  resolvedReferences: Record<string, string>;
  reviewedBy: string;
}

/** Emitted by the target service after creating the entity for an approved document. */
export interface IngestionEntityCreatedPayload {
  documentId: string;
  entityType: string;
  entityId: string;
}

export interface SubscriptionActivatedPayload {
  email: string;
  roleCode: string;
  planName: string;
  subscriptionId: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  city?: string;
  country?: string;
}

export interface SubscriptionExpiredPayload {
  email: string;
  roleCode: string;
  subscriptionId: string;
}

export interface SubscriptionRefundedPayload {
  email: string;
  roleCode: string;
  subscriptionId: string;
}
