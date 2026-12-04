import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsUUID, IsString } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class RefereesArgs extends PaginatedSearchArgs {
  @Field(() => ID, { nullable: true, description: 'Filter referees by federation' })
  @IsOptional()
  @IsUUID()
  federationId?: string;

  @Field(() => String, {
    nullable: true,
    description: 'Filter by ISO 3166-1 alpha-3 nationality code (e.g. GAM)',
  })
  @IsOptional()
  @IsString()
  nationality?: string;
}
