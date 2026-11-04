import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsBoolean, IsInt, Length, Min } from 'class-validator';

@InputType()
export class CreateCompetitionInput {
  @Field()
  @IsUUID()
  seasonId!: string;

  @Field()
  @IsString()
  @Length(1, 100)
  name!: string;

  @Field()
  @IsString()
  @Length(1, 30)
  code!: string;

  @Field()
  @IsString()
  @Length(1, 20)
  competitionType!: string;

  @Field(() => Int, {
    nullable: true,
    defaultValue: 1,
    description: 'Division tier: 1 = top, 2 = second, ...',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  divisionLevel?: number;

  @Field({
    nullable: true,
    description:
      'ISO 3166-1 alpha-2 country code (e.g. NG), as in countries.isoCode; null for international',
  })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  countryCode?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  federationId?: string;

  @Field({ nullable: true, defaultValue: 'MASCULINE' })
  @IsOptional()
  @IsString()
  gender?: string;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  logoUrl?: string;
}
