import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

@ObjectType({ description: "A player's participation in a match (from the match sheet)" })
@Directive('@key(fields: "id")')
export class MatchLineupType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Match ID' })
  matchId!: string;

  @Field({ description: 'Team ID' })
  teamId!: string;

  @Field({ nullable: true, description: 'Player ID (resolved) or null if only the name is known' })
  playerId?: string;

  @Field({ nullable: true, description: 'Raw player name from the sheet' })
  playerName?: string;

  @Field({ description: 'Role: STARTER | SUBSTITUTE' })
  role!: string;

  @Field(() => Int, { nullable: true, description: 'Shirt number' })
  shirtNumber?: number;

  @Field({ description: 'Whether the player is the captain' })
  isCaptain!: boolean;

  @Field({ description: 'Whether the player is the goalkeeper' })
  isGoalkeeper!: boolean;

  @Field(() => Int, { nullable: true, description: 'Minute the player entered (starter = 0)' })
  minuteOn?: number;

  @Field(() => Int, {
    nullable: true,
    description: 'Minute the player left (null = played to the final whistle)',
  })
  minuteOff?: number;

  @Field(() => Int, { nullable: true, description: 'Total minutes played in the match' })
  minutesPlayed?: number;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
