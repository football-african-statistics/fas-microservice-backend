export const EVENTS = {
  SUBSCRIPTION_ACTIVATED: 'subscription.activated',
  SUBSCRIPTION_EXPIRED: 'subscription.expired',
  SUBSCRIPTION_REFUNDED: 'subscription.refunded',
} as const;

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
