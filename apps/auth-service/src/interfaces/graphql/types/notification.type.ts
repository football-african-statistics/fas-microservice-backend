import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';
import { UserNotificationKind, UserNotificationType } from '@domain/types/user-notification.type';

registerEnumType(UserNotificationKind, {
  name: 'UserNotificationKind',
  description: 'Sports in-app notification kind',
});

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
export class UserNotificationInfoType {
  @Field(() => ID)
  id!: string;

  @Field(() => UserNotificationKind)
  type!: UserNotificationType;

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
  @Field(() => [UserNotificationInfoType])
  items!: UserNotificationInfoType[];

  @Field(() => Int)
  unreadCount!: number;
}
