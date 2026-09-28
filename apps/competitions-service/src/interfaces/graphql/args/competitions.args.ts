import { ArgsType, Field, Int, ID } from '@nestjs/graphql';
import { IsOptional, IsInt, Min, IsBoolean, IsString, IsUUID } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class CompetitionsArgs extends PaginatedSearchArgs {
  @Field(() => ID, { nullable: true, description: 'Filter competitions by season' })
  @IsOptional()
  @IsUUID()
  seasonId?: string;

  @Field(() => Int, { nullable: true, description: 'Filter by division tier (1 = top division)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  divisionLevel?: number;

  @Field(() => Boolean, {
    nullable: true,
    description:
      'Filter by scope: true = international (no country), false = national (has country). Omit for all.',
  })
  @IsOptional()
  @IsBoolean()
  international?: boolean;

  @Field(() => String, {
    nullable: true,
    description: 'Filter by ISO country code (national competitions of a given country)',
  })
  @IsOptional()
  @IsString()
  countryCode?: string;
}
