export const EVENTS = {
  SUBSCRIPTION_ACTIVATED: 'subscription.activated',
  SUBSCRIPTION_EXPIRED: 'subscription.expired',
  SUBSCRIPTION_REFUNDED: 'subscription.refunded',
  INGESTION_APPROVED: 'ingestion.approved',
} as const;

export interface IngestionApprovedPayload {
  documentId: string;
  documentType: string;
  extractedData: Record<string, any>;
  resolvedReferences: Record<string, string>;
  reviewedBy: string;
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
