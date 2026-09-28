import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Football coach entity' })
export class CoachType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Coach first name' })
  firstName!: string;

  @Field({ description: 'Coach last name' })
  lastName!: string;

  @Field({ description: 'Date of birth' })
  dateOfBirth!: Date;

  @Field({ description: 'Nationality code (3 chars)' })
  nationality!: string;

  @Field(() => [String], { description: 'Languages spoken' })
  languages!: string[];

  @Field({ description: 'Coaching license type' })
  licenseType!: string;

  @Field({ nullable: true, description: 'Contract end date' })
  contractUntil?: Date;

  @Field({ nullable: true, description: 'Assistant coach name' })
  assistantName?: string;

  @Field({ nullable: true, description: 'Current team ID' })
  currentTeamId?: string;

  @Field({
    nullable: true,
    description: 'Cognito sub of the account linked to this profile (null if unclaimed)',
  })
  userId?: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
