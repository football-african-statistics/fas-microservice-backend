import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsUUID, IsString, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationArgs } from '@fas/shared';

@ArgsType()
export class MatchesArgs extends PaginationArgs {
  @Field(() => ID, { nullable: true, description: 'Filter by fixture (matchday)' })
  @IsOptional()
  @IsUUID()
  fixtureId?: string;

  @Field(() => ID, { nullable: true, description: 'Filter by stage' })
  @IsOptional()
  @IsUUID()
  stageId?: string;

  @Field(() => ID, { nullable: true, description: 'Filter by competition' })
  @IsOptional()
  @IsUUID()
  competitionId?: string;

  @Field(() => ID, { nullable: true, description: 'Filter by team (home or away)' })
  @IsOptional()
  @IsUUID()
  teamId?: string;

  @Field(() => String, {
    nullable: true,
    description: 'Filter by status: SCHEDULED | LIVE | FINISHED | POSTPONED | CANCELLED',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @Field(() => Date, { nullable: true, description: 'Only matches kicking off on/after this date' })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  dateFrom?: Date;

  @Field(() => Date, {
    nullable: true,
    description: 'Only matches kicking off on/before this date',
  })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  dateTo?: Date;
}
