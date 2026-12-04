import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Result of generating a league schedule' })
export class GeneratedScheduleType {
  @Field(() => ID)
  stageId!: string;

  @Field(() => Int, { description: 'Number of matchdays created' })
  matchdays!: number;

  @Field(() => Int, { description: 'Number of matches created' })
  matchesCreated!: number;
}
