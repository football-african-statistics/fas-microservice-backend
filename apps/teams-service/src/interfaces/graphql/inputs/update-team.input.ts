import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, IsBoolean, Length } from 'class-validator';

@InputType()
export class UpdateTeamInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  federationId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  isNationalTeam?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  teamGender?: string;
}
