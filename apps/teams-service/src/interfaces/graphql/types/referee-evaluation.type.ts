import { ObjectType, Field, ID, Int, Float } from '@nestjs/graphql';

@ObjectType({ description: 'A post-match referee performance evaluation (CONFIDENTIAL)' })
export class RefereeEvaluationType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'Referee ID' })
  refereeId!: string;

  @Field(() => ID, { nullable: true, description: 'Evaluated match ID (cross-service)' })
  matchId?: string;

  @Field(() => ID, { nullable: true, description: 'Commissioner (evaluator) user ID' })
  evaluatorId?: string;

  @Field(() => Int, { description: 'Game control score (0-10)' })
  gameControl!: number;

  @Field(() => Int, { description: 'Rule application score (0-10)' })
  ruleApplication!: number;

  @Field(() => Int, { description: 'Positioning score (0-10)' })
  positioning!: number;

  @Field(() => Int, { description: 'Communication score (0-10)' })
  communication!: number;

  @Field(() => Float, { description: 'Average of the four qualitative competency scores' })
  overallScore!: number;

  @Field(() => Int, { nullable: true, description: 'Physical condition score (0-100)' })
  physicalCondition?: number;

  @Field(() => Int, { description: 'Count of controversial/overturned decisions' })
  conflictedDecisions!: number;

  @Field({ nullable: true, description: 'Report notes (free text)' })
  reportNotes?: string;

  @Field({ description: 'Security classification (always CONFIDENTIAL)' })
  dataTier!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}

@ObjectType({ description: "Accumulated averages of a referee's evaluations (CONFIDENTIAL)" })
export class RefereeEvaluationSummaryType {
  @Field(() => ID, { description: 'Referee ID' })
  refereeId!: string;

  @Field(() => Int, { description: 'Number of evaluations' })
  evaluationsCount!: number;

  @Field(() => Float, { nullable: true, description: 'Average game control' })
  avgGameControl?: number;

  @Field(() => Float, { nullable: true, description: 'Average rule application' })
  avgRuleApplication?: number;

  @Field(() => Float, { nullable: true, description: 'Average positioning' })
  avgPositioning?: number;

  @Field(() => Float, { nullable: true, description: 'Average communication' })
  avgCommunication?: number;

  @Field(() => Float, { nullable: true, description: 'Average overall score' })
  avgOverall?: number;
}
