import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsOptional, IsBoolean, IsDateString, Length } from 'class-validator';

@InputType()
export class CreateSeasonInput {
  @Field()
  @IsString()
  @Length(1, 20)
  code!: string;

  @Field()
  @IsString()
  @Length(1, 50)
  name!: string;

  @Field()
  @IsDateString()
  startDate!: Date;

  @Field()
  @IsDateString()
  endDate!: Date;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
