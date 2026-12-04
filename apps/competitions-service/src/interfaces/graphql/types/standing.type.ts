import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

@ObjectType({ description: 'League standing entry' })
@Directive('@key(fields: "id")')
export class StandingType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Stage ID' })
  stageId!: string;

  @Field({ description: 'Team ID' })
  teamId!: string;

  @Field(() => Int, { description: 'Matches played' })
  played!: number;

  @Field(() => Int, { description: 'Matches won' })
  won!: number;

  @Field(() => Int, { description: 'Matches drawn' })
  drawn!: number;

  @Field(() => Int, { description: 'Matches lost' })
  lost!: number;

  @Field(() => Int, { description: 'Goals scored' })
  goalsFor!: number;

  @Field(() => Int, { description: 'Goals conceded' })
  goalsAgainst!: number;

  @Field(() => Int, { description: 'Goal difference' })
  goalDifference!: number;

  @Field(() => Int, { description: 'Total points' })
  points!: number;

  @Field(() => Int, { nullable: true, description: 'Table position' })
  position?: number;

  @Field({ nullable: true, description: 'Group name (e.g. Group A)' })
  group?: string;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
