import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'A referee assigned to a role in a match (referee crew)' })
export class MatchRefereeAssignmentType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'Match ID' })
  matchId!: string;

  @Field(() => ID, { nullable: true, description: 'Referee ID (cross-service UUID)' })
  refereeId?: string;

  @Field({ nullable: true, description: 'Raw referee name when refereeId is unresolved' })
  refereeName?: string;

  @Field({
    description: 'MAIN | ASSISTANT_1 | ASSISTANT_2 | FOURTH_OFFICIAL | VAR | AVAR',
  })
  role!: string;

  @Field({ description: 'RESTRICTED (under reserve) | PUBLISHED (disclosed)' })
  status!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
