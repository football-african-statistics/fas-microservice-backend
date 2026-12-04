import { ObjectType, Field, ID, Int, Float } from '@nestjs/graphql';

@ObjectType({
  description: "A player's aggregated statistics across a season (feeds the player profile)",
})
export class PlayerSeasonStatsType {
  @Field(() => ID)
  seasonId!: string;

  @Field(() => ID)
  playerId!: string;

  @Field(() => Int, { description: 'Matches with recorded statistics (appearances)' })
  appearances!: number;

  // Season totals
  @Field(() => Int, { description: 'Total minutes played' })
  totalMinutes!: number;

  @Field(() => Int, { description: 'Total goals' })
  totalGoals!: number;

  @Field(() => Int, { description: 'Total assists' })
  totalAssists!: number;

  @Field(() => Int, { description: 'Total yellow cards' })
  totalYellowCards!: number;

  @Field(() => Int, { description: 'Total red cards' })
  totalRedCards!: number;

  @Field(() => Int, { description: 'Total shots on target' })
  totalShotsOnTarget!: number;

  // Averages per match
  @Field(() => Float, { nullable: true, description: 'Average passes completed per match' })
  avgPassesCompleted?: number;

  @Field(() => Float, { nullable: true, description: 'Average distance covered (km) per match' })
  avgDistanceKm?: number;
}
