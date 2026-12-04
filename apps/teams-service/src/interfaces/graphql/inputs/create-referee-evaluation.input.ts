import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsInt, Min, Max, IsString, MaxLength } from 'class-validator';

@InputType()
export class CreateRefereeEvaluationInput {
  @Field(() => ID)
  @IsUUID()
  refereeId!: string;

  @Field(() => ID, { nullable: true, description: 'Evaluated match ID (cross-service)' })
  @IsOptional()
  @IsUUID()
  matchId?: string;

  @Field(() => ID, { nullable: true, description: 'Commissioner (evaluator) user ID' })
  @IsOptional()
  @IsUUID()
  evaluatorId?: string;

  @Field(() => Int, { description: 'Game control score (0-10)' })
  @IsInt()
  @Min(0)
  @Max(10)
  gameControl!: number;

  @Field(() => Int, { description: 'Rule application score (0-10)' })
  @IsInt()
  @Min(0)
  @Max(10)
  ruleApplication!: number;

  @Field(() => Int, { description: 'Positioning score (0-10)' })
  @IsInt()
  @Min(0)
  @Max(10)
  positioning!: number;

  @Field(() => Int, { description: 'Communication score (0-10)' })
  @IsInt()
  @Min(0)
  @Max(10)
  communication!: number;

  @Field(() => Int, { nullable: true, description: 'Physical condition score (0-100)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  physicalCondition?: number;

  @Field(() => Int, { nullable: true, description: 'Count of controversial/overturned decisions' })
  @IsOptional()
  @IsInt()
  @Min(0)
  conflictedDecisions?: number;

  @Field({ nullable: true, description: 'Report notes (free text)' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reportNotes?: string;
}
