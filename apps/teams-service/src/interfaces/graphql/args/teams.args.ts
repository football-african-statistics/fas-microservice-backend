import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsUUID, IsBoolean } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class TeamsArgs extends PaginatedSearchArgs {
  @Field(() => ID, { nullable: true, description: 'Filter teams by federation' })
  @IsOptional()
  @IsUUID()
  federationId?: string;

  @Field(() => Boolean, {
    nullable: true,
    description: 'Filter by national teams (true) or clubs (false). Omit for all.',
  })
  @IsOptional()
  @IsBoolean()
  isNationalTeam?: boolean;
}
