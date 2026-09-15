import { ArgsType, Field, Int } from '@nestjs/graphql';
import { IsOptional, IsInt, Min } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class CompetitionsArgs extends PaginatedSearchArgs {
  @Field(() => Int, { nullable: true, description: 'Filter by division tier (1 = top division)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  divisionLevel?: number;
}
