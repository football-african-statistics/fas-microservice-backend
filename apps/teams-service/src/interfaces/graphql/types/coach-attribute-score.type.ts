import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Coach attribute score entry' })
export class CoachAttributeScoreType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Coach ID' })
  coachId!: string;

  @Field({ description: 'Attribute ID' })
  attributeId!: string;

  @Field(() => Int, { description: 'Score value (1-100)' })
  scoreValue!: number;

  @Field({ description: 'Evaluation date' })
  evaluationDate!: Date;

  @Field({ description: 'Whether this is the current score' })
  isCurrent!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
