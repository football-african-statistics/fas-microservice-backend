import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsBoolean, Length } from 'class-validator';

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

  @Field({ nullable: true })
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
