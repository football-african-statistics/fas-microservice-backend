import { InputType, Field, Int } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsInt, Min, Max } from 'class-validator';

@InputType()
export class UpsertTeamMatchStatisticInput {
  @Field()
  @IsUUID()
  matchId!: string;

  @Field()
  @IsUUID()
  teamId!: string;

  @Field(() => Int, { nullable: true, description: 'Ball possession percentage (0-100)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  possession?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  totalShots?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  shotsOnTarget?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  corners?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  fouls?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  offsides?: number;
}
