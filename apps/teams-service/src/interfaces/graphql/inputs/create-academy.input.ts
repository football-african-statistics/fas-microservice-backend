import { InputType, Field, Int } from '@nestjs/graphql';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

@InputType()
export class CreateAcademyInput {
  @Field()
  @IsString()
  @Length(1, 150)
  name!: string;

  @Field({ description: 'ISO 3166-1 alpha-2 country code' })
  @IsString()
  @Length(2, 2)
  @Matches(/^[A-Za-z]{2}$/, { message: 'countryCode must be an ISO alpha-2 code' })
  countryCode!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  federationId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  city?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1800)
  @Max(2100)
  founded?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 150)
  founder?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 255)
  website?: string;

  @Field({ nullable: true, defaultValue: 'UNKNOWN' })
  @IsOptional()
  @IsString()
  @IsIn(['MALE', 'FEMALE', 'MIXED', 'UNKNOWN'])
  gender?: string;

  @Field(() => [Int], { nullable: true })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(5, { each: true })
  @Max(23, { each: true })
  ageGroups?: number[];

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @Field({ nullable: true, description: 'Existing senior team, when applicable' })
  @IsOptional()
  @IsUUID()
  seniorTeamId?: string;
}
