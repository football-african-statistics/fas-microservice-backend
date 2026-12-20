import { Field, ID, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

@ObjectType({ description: 'Real-time in-app notification for the connected user' })
export class UserNotification {
  @Field(() => ID)
  id!: string;

  @Field()
  type!: 'GOAL' | 'RESULT';

  @Field()
  title!: string;

  @Field()
  body!: string;

  @Field(() => GraphQLJSON)
  data!: Record<string, unknown>;

  @Field(() => String)
  createdAt!: string;

  @Field()
  update!: boolean;
}
