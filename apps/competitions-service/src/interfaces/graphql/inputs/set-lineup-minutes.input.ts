import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsInt, Min, Max } from 'class-validator';

/**
 * Register the minutes a player was on the pitch in a match. The lineup row can
 * be targeted directly by lineupId, or resolved by (matchId, playerId).
 */
@InputType()
export class SetLineupMinutesInput {
  @Field(() => ID, { nullable: true, description: 'Lineup row ID (preferred)' })
  @IsOptional()
  @IsUUID()
  lineupId?: string;

  @Field(() => ID, { nullable: true, description: 'Match ID (with playerId, if no lineupId)' })
  @IsOptional()
  @IsUUID()
  matchId?: string;

  @Field(() => ID, { nullable: true, description: 'Player ID (with matchId, if no lineupId)' })
  @IsOptional()
  @IsUUID()
  playerId?: string;

  @Field(() => Int, { nullable: true, description: 'Minute the player entered (starter = 0)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(150)
  minuteOn?: number;

  @Field(() => Int, {
    nullable: true,
    description: 'Minute the player left (omit if played to the final whistle)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(150)
  minuteOff?: number;

  @Field(() => Int, {
    nullable: true,
    description: 'Match duration in minutes used to close open spells (default 90)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(150)
  matchDurationMinutes?: number;
}
