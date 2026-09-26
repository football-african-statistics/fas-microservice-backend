import { ObjectType, Field, ID, Int, Float, Directive } from '@nestjs/graphql';

@ObjectType({ description: "A player's individual statistics for a single match" })
@Directive('@key(fields: "id")')
export class PlayerMatchStatisticType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'Match ID' })
  matchId!: string;

  @Field(() => ID, { description: 'Player ID (resolve name via teams subgraph)' })
  playerId!: string;

  @Field(() => ID, { description: 'Team ID (resolve name via teams subgraph)' })
  teamId!: string;

  @Field(() => Int, { description: 'Minutes played' })
  minutesPlayed!: number;

  @Field(() => Int, { description: 'Goals scored' })
  goals!: number;

  @Field(() => Int, { description: 'Assists' })
  assists!: number;

  @Field(() => Int, { description: 'Shots on target' })
  shotsOnTarget!: number;

  @Field(() => Int, { description: 'Shots off target' })
  shotsOffTarget!: number;

  @Field(() => Int, { description: 'Completed passes' })
  passesCompleted!: number;

  @Field(() => Int, { description: 'Total passes attempted' })
  passesTotal!: number;

  @Field(() => Int, { description: 'Fouls committed' })
  foulsCommitted!: number;

  @Field(() => Int, { description: 'Fouls drawn' })
  foulsDrawn!: number;

  @Field(() => Int, { description: 'Yellow cards' })
  yellowCards!: number;

  @Field(() => Int, { description: 'Red cards' })
  redCards!: number;

  @Field(() => Float, { description: 'Distance covered in km' })
  distanceCoveredKm!: number;

  @Field({ description: 'Security classification' })
  dataTier!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
