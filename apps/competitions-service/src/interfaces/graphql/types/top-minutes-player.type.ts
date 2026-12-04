import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'A player ranked by total minutes played in a stage' })
export class TopMinutesPlayerType {
  @Field(() => Int, { description: 'Rank position (1-based)' })
  position!: number;

  @Field(() => ID, { description: 'Player ID' })
  playerId!: string;

  @Field(() => ID, { description: 'Team ID' })
  teamId!: string;

  @Field(() => Int, { description: 'Total minutes played across the stage' })
  minutes!: number;

  @Field(() => Int, { description: 'Number of matches the player appeared in' })
  appearances!: number;
}
