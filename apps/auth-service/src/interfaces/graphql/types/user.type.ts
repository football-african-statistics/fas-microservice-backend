import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Platform user account' })
export class UserType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Email address' })
  email!: string;

  @Field(() => [String], { description: 'Role codes held by the user' })
  roles!: string[];

  @Field({ description: 'Account creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}

@ObjectType({ description: 'Paginated list of users' })
export class UsersResponse {
  @Field(() => [UserType])
  items!: UserType[];

  @Field(() => Int, { description: 'Total users matching the filter' })
  total!: number;

  @Field(() => Int, { description: 'Current page (1-based)' })
  page!: number;

  @Field(() => Int, { description: 'Page size' })
  limit!: number;
}
