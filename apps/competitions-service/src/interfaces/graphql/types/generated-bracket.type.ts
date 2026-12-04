import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Result of generating a cup bracket' })
export class GeneratedBracketType {
  @Field(() => ID)
  stageId!: string;

  @Field(() => Int, { description: 'Number of rounds in the bracket' })
  rounds!: number;

  @Field(() => Int, { description: 'Total ties created' })
  tiesCreated!: number;

  @Field(() => Int, { description: 'First-round matches created' })
  firstRoundMatches!: number;
}
