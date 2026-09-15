import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

@ObjectType({ description: "A team's collective statistics for a single match" })
@Directive('@key(fields: "id")')
export class TeamMatchStatisticType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'Match ID' })
  matchId!: string;

  @Field(() => ID, { description: 'Team ID (resolve name via teams subgraph)' })
  teamId!: string;

  @Field(() => Int, { nullable: true, description: 'Ball possession percentage (0-100)' })
  possession?: number;

  @Field(() => Int, { nullable: true })
  totalShots?: number;

  @Field(() => Int, { nullable: true })
  shotsOnTarget?: number;

  @Field(() => Int, { nullable: true })
  corners?: number;

  @Field(() => Int, { nullable: true })
  fouls?: number;

  @Field(() => Int, { nullable: true })
  offsides?: number;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
