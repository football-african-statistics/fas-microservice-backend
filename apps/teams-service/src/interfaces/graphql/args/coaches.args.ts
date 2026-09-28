import { ArgsType, Field } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class CoachesArgs extends PaginatedSearchArgs {
  @Field(() => String, {
    nullable: true,
    description: 'Filter by ISO 3166-1 alpha-3 nationality code (e.g. CMR)',
  })
  @IsOptional()
  @IsString()
  nationality?: string;
}
