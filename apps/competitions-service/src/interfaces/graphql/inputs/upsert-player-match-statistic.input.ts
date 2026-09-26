import { InputType, Field, Int, Float } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsInt, IsNumber, Min, Max } from 'class-validator';

@InputType()
export class UpsertPlayerMatchStatisticInput {
  @Field()
  @IsUUID()
  matchId!: string;

  @Field()
  @IsUUID()
  playerId!: string;

  @Field()
  @IsUUID()
  teamId!: string;

  @Field(() => Int, { nullable: true, description: 'Minutes played (0-120)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  minutesPlayed?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  goals?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  assists?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  shotsOnTarget?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  shotsOffTarget?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  passesCompleted?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  passesTotal?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  foulsCommitted?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  foulsDrawn?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2)
  yellowCards?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  redCards?: number;

  @Field(() => Float, { nullable: true, description: 'Distance covered in km' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  distanceCoveredKm?: number;
}
