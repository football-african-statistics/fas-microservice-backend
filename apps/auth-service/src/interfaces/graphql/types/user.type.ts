import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

// NOTE: the GraphQL type name is "UserAccount" (not "UserType") because auth's
// role enum is already registered as "UserType" in user-type.enum.ts.
@ObjectType('UserAccount', { description: 'Platform user account' })
export class UserAccountType {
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
  @Field(() => [UserAccountType])
  items!: UserAccountType[];

  @Field(() => Int, { description: 'Total users matching the filter' })
  total!: number;

  @Field(() => Int, { description: 'Current page (1-based)' })
  page!: number;

  @Field(() => Int, { description: 'Page size' })
  limit!: number;
}
