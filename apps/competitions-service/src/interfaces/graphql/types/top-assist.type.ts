import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'A row of the top assists table for a stage/league' })
export class TopAssistType {
  @Field(() => Int, { description: 'Rank position (1-based), ordered by assists desc' })
  position!: number;

  @Field(() => ID, { description: 'Player ID (resolve name/profile via teams subgraph)' })
  playerId!: string;

  @Field(() => ID, { description: 'Team ID (resolve name via teams subgraph)' })
  teamId!: string;

  @Field(() => Int, { description: 'Total assists (ASSIST events)' })
  assists!: number;
}
