import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsBoolean, IsOptional, IsUUID, Length } from 'class-validator';

@InputType()
export class UpdateCountryInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  isoCode?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  cafMember?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  continentId?: string;
}
