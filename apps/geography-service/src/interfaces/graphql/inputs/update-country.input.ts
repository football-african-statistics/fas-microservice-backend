import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsBoolean, IsOptional, Length } from 'class-validator';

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
  @IsString()
  flagEmoji?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  cafMember?: boolean;
}
