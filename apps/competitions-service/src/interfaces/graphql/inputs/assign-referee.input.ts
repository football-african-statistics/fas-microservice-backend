import { InputType, Field, ID } from '@nestjs/graphql';
import { IsUUID, IsOptional, IsIn, IsString, MaxLength } from 'class-validator';

/** Valid referee roles in a match crew. */
export const REFEREE_ROLES = [
  'MAIN',
  'ASSISTANT_1',
  'ASSISTANT_2',
  'FOURTH_OFFICIAL',
  'VAR',
  'AVAR',
  'COMMISSIONER',
  'REFEREE_ASSESSOR',
] as const;

@InputType()
export class AssignRefereeInput {
  @Field(() => ID)
  @IsUUID()
  matchId!: string;

  @Field(() => ID, { nullable: true, description: 'Referee ID (cross-service UUID)' })
  @IsOptional()
  @IsUUID()
  refereeId?: string;

  @Field({ nullable: true, description: 'Raw referee name when refereeId is unresolved' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  refereeName?: string;

  @Field({
    description:
      'MAIN | ASSISTANT_1 | ASSISTANT_2 | FOURTH_OFFICIAL | VAR | AVAR | COMMISSIONER | REFEREE_ASSESSOR',
  })
  @IsIn(REFEREE_ROLES as unknown as string[])
  role!: string;
}
