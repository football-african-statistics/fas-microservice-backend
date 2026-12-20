/**
 * Notification kind values shared by the domain, persistence and GraphQL layer.
 *
 * Using a const object (instead of a TS `enum`) keeps the values assignable to
 * plain 'GOAL' / 'RESULT' strings while still being a runtime enum object that
 * NestJS can register with `registerEnumType`.
 */
export const UserNotificationKind = {
  GOAL: 'GOAL',
  RESULT: 'RESULT',
} as const;

export type UserNotificationType = (typeof UserNotificationKind)[keyof typeof UserNotificationKind];
