import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'A player entry within a national-team squad' })
export class SquadPlayerType {
  @Field(() => ID)
  playerId!: string;

  @Field({ description: 'Full name' })
  name!: string;

  @Field(() => Int, { nullable: true, description: 'Shirt number' })
  shirtNumber?: number;

  @Field({ description: 'Position: GOALKEEPER | DEFENDER | MIDFIELDER | FORWARD' })
  position!: string;

  @Field(() => ID, { nullable: true, description: "Club team ID (the player's club)" })
  clubTeamId?: string;

  @Field(() => Int, { description: 'Caps: number of international appearances' })
  caps!: number;

  @Field(() => Int, { nullable: true, description: 'Estimated market value in EUR' })
  marketValue?: number;

  @Field({ description: 'Whether the player is the captain' })
  isCaptain!: boolean;
}

@ObjectType({ description: 'National-team coach summary' })
export class SquadCoachType {
  @Field(() => ID)
  coachId!: string;

  @Field({ description: 'Full name' })
  name!: string;

  @Field({ description: 'Nationality code (3 chars)' })
  nationality!: string;

  @Field({ nullable: true, description: 'Assistant coach name' })
  assistantName?: string;
}

@ObjectType({ description: 'An AFCON participation / title entry for the national team' })
export class AfconHistoryType {
  @Field({ description: 'Achievement title (e.g. "AFCON 2017 Winner")' })
  title!: string;

  @Field(() => Int, { nullable: true, description: 'Year' })
  year?: number;
}

@ObjectType({
  description:
    "A national team's squad grouped by position, with coach, captain, caps, values, AFCON history and FIFA ranking",
})
export class NationalTeamSquadType {
  @Field(() => ID, { description: 'National team ID' })
  teamId!: string;

  @Field({ description: 'National team name' })
  teamName!: string;

  @Field(() => Int, { nullable: true, description: 'FIFA ranking position' })
  fifaRanking?: number;

  @Field(() => SquadCoachType, { nullable: true, description: 'Head coach' })
  coach?: SquadCoachType;

  @Field(() => [SquadPlayerType], { description: 'Goalkeepers' })
  goalkeepers!: SquadPlayerType[];

  @Field(() => [SquadPlayerType], { description: 'Defenders' })
  defenders!: SquadPlayerType[];

  @Field(() => [SquadPlayerType], { description: 'Midfielders' })
  midfielders!: SquadPlayerType[];

  @Field(() => [SquadPlayerType], { description: 'Forwards' })
  forwards!: SquadPlayerType[];

  @Field(() => [AfconHistoryType], { description: 'AFCON history (from player achievements)' })
  afconHistory!: AfconHistoryType[];
}
