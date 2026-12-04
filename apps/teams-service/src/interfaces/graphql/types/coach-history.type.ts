import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Coach career history entry' })
export class CoachHistoryType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Coach ID' })
  coachId!: string;

  @Field({ description: 'Team name' })
  teamName!: string;

  @Field({ description: 'Country code (3 chars)' })
  countryCode!: string;

  @Field({ description: 'Role at the team' })
  role!: string;

  @Field(() => Int, { description: 'Start year' })
  startYear!: number;

  @Field(() => Int, { nullable: true, description: 'End year' })
  endYear?: number;

  @Field({ nullable: true, description: 'Achievement badge' })
  achievementBadge?: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
