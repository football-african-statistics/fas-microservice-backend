import { ArgsType, Field, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { PaginatedSearchArgs } from '@fas/shared';

@ArgsType()
export class AcademiesArgs extends PaginatedSearchArgs {
  @Field({ nullable: true, description: 'ISO 3166-1 alpha-2 country code' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  countryCode?: string;

  @Field({ nullable: true, description: 'Gender segment (MALE, FEMALE, MIXED, UNKNOWN)' })
  @IsOptional()
  @IsString()
  gender?: string;

  @Field(() => Int, { nullable: true, description: 'Age group, e.g. 17' })
  @IsOptional()
  @IsInt()
  @Min(1)
  age?: number;
}
