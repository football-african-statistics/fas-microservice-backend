import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsBoolean, IsOptional, Length } from 'class-validator';

@InputType()
export class CreateCountryInput {
  @Field()
  @IsString()
  name!: string;

  @Field()
  @IsString()
  @Length(2, 2)
  isoCode!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  flagEmoji?: string;

  @Field({ defaultValue: false })
  @IsBoolean()
  cafMember!: boolean;
}
