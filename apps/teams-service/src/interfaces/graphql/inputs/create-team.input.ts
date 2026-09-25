import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsBoolean, IsInt, Min, Length } from 'class-validator';

@InputType()
export class CreateTeamInput {
  @Field()
  @IsString()
  @Length(1, 100)
  name!: string;

  @Field()
  @IsUUID()
  federationId!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isNationalTeam?: boolean;

  @Field({ nullable: true, defaultValue: 'MASCULINE' })
  @IsOptional()
  @IsString()
  teamGender?: string;

  @Field(() => Int, { nullable: true, description: "National team's FIFA ranking position" })
  @IsOptional()
  @IsInt()
  @Min(1)
  fifaRanking?: number;
}
