import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: "A single recent result in a team's form guide" })
export class TeamFormResultType {
  @Field(() => ID, { description: 'Match ID' })
  matchId!: string;

  @Field({ nullable: true, description: 'Kick-off date/time' })
  kickOff?: Date;

  @Field(() => ID, { description: 'Opponent team ID (resolve name via teams subgraph)' })
  opponentTeamId!: string;

  @Field({ description: 'Whether the team played at home' })
  isHome!: boolean;

  @Field(() => Int, { description: 'Goals scored by the team' })
  goalsFor!: number;

  @Field(() => Int, { description: 'Goals conceded by the team' })
  goalsAgainst!: number;

  @Field({ description: 'Outcome from the team perspective: W | D | L' })
  outcome!: string;
}

@ObjectType({ description: "A team's recent form within a stage (most recent first)" })
export class TeamFormType {
  @Field(() => ID, { description: 'Team ID (resolve name via teams subgraph)' })
  teamId!: string;

  @Field({ description: 'Compact form string, most recent first (e.g. "WWDLW")' })
  form!: string;

  @Field(() => [TeamFormResultType], { description: 'The recent results, most recent first' })
  results!: TeamFormResultType[];
}
