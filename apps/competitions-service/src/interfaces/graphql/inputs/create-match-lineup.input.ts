import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsString, IsInt, IsBoolean, Length, Min } from 'class-validator';

@InputType()
export class CreateMatchLineupInput {
  @Field(() => ID)
  @IsUUID()
  matchId!: string;

  @Field(() => ID)
  @IsUUID()
  teamId!: string;

  @Field(() => ID, { nullable: true, description: 'Resolved player ID (teams subgraph)' })
  @IsOptional()
  @IsUUID()
  playerId?: string;

  @Field({ nullable: true, description: 'Raw name from the sheet when playerId is unresolved' })
  @IsOptional()
  @IsString()
  @Length(1, 150)
  playerName?: string;

  @Field({ nullable: true, defaultValue: 'STARTER', description: 'STARTER | SUBSTITUTE' })
  @IsOptional()
  @IsString()
  @Length(1, 20)
  role?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  shirtNumber?: number;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isCaptain?: boolean;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isGoalkeeper?: boolean;
}
