import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';
import type { UserNotificationType as NotificationKind } from '@infrastructure/persistence/postgres/entities/user-notification.orm-entity';

@ObjectType({ description: 'Delivery preferences for in-app sports notifications' })
export class NotificationPreferencesType {
  @Field()
  goalsEnabled!: boolean;

  @Field()
  resultsEnabled!: boolean;

  @Field(() => [ID])
  leagueIds!: string[];

  @Field(() => [ID])
  clubIds!: string[];

  @Field(() => [ID])
  playerIds!: string[];
}

@ObjectType({ description: 'In-app notification stored for the current user' })
export class UserNotificationType {
  @Field(() => ID)
  id!: string;

  @Field()
  type!: NotificationKind;

  @Field()
  title!: string;

  @Field()
  body!: string;

  @Field(() => GraphQLJSON)
  data!: Record<string, unknown>;

  @Field(() => String, { nullable: true })
  readAt?: string | null;

  @Field(() => String)
  createdAt!: string;

  @Field(() => Int, { description: 'Unread notifications for the current user' })
  unreadCount!: number;
}

@ObjectType({ description: 'Paginated in-app notifications' })
export class MyNotificationsType {
  @Field(() => [UserNotificationType])
  items!: UserNotificationType[];

  @Field(() => Int)
  unreadCount!: number;
}
