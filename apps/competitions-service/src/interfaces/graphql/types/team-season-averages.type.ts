import { ObjectType, Field, ID, Int, Float } from '@nestjs/graphql';

@ObjectType({ description: "A team's average collective statistics across a season" })
export class TeamSeasonAveragesType {
  @Field(() => ID)
  seasonId!: string;

  @Field(() => ID)
  teamId!: string;

  @Field(() => Int, { description: 'Number of matches with recorded statistics' })
  matchesCounted!: number;

  @Field(() => Float, { nullable: true, description: 'Average possession %' })
  avgPossession?: number;

  @Field(() => Float, { nullable: true })
  avgTotalShots?: number;

  @Field(() => Float, { nullable: true })
  avgShotsOnTarget?: number;

  @Field(() => Float, { nullable: true })
  avgCorners?: number;

  @Field(() => Float, { nullable: true })
  avgFouls?: number;

  @Field(() => Float, { nullable: true })
  avgOffsides?: number;
}
