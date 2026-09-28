import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';
import { MatchStatus } from '@fas/shared';

@ObjectType({ description: 'Match entity' })
@Directive('@key(fields: "id")')
export class MatchType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Fixture ID' })
  fixtureId!: string;

  @Field({ description: 'Home team ID' })
  homeTeamId!: string;

  @Field({ description: 'Away team ID' })
  awayTeamId!: string;

  @Field({ nullable: true, description: 'Stadium ID' })
  stadiumId?: string;

  @Field({ nullable: true, description: 'Referee ID' })
  refereeId?: string;

  @Field({ nullable: true, description: 'Kick-off time' })
  kickOff?: Date;

  @Field(() => Int, { nullable: true, description: 'Home team score' })
  homeScore?: number;

  @Field(() => Int, { nullable: true, description: 'Away team score' })
  awayScore?: number;

  @Field(() => Int, { nullable: true, description: 'Home goals in extra time' })
  homeScoreEt?: number;

  @Field(() => Int, { nullable: true, description: 'Away goals in extra time' })
  awayScoreEt?: number;

  @Field(() => Int, { nullable: true, description: 'Home penalty shootout goals' })
  homePenalties?: number;

  @Field(() => Int, { nullable: true, description: 'Away penalty shootout goals' })
  awayPenalties?: number;

  @Field(() => MatchStatus, { description: 'Match status' })
  status!: MatchStatus;

  @Field(() => Int, { nullable: true, description: 'Match attendance' })
  attendance?: number;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
