import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'A past match officiated by a referee (history entry)' })
export class RefereeMatchHistoryType {
  @Field(() => ID, { description: 'Match ID' })
  matchId!: string;

  @Field({ description: 'Role the referee held in that match' })
  role!: string;

  @Field(() => ID, { description: 'Home team ID' })
  homeTeamId!: string;

  @Field(() => ID, { description: 'Away team ID' })
  awayTeamId!: string;

  @Field({ nullable: true, description: 'Kick-off date/time' })
  kickOff?: Date;

  @Field({ description: 'Match status' })
  status!: string;

  @Field(() => Int, { nullable: true, description: 'Home score' })
  homeScore?: number;

  @Field(() => Int, { nullable: true, description: 'Away score' })
  awayScore?: number;
}
