import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsOptional, IsInt, IsBoolean, Length, Min } from 'class-validator';

@InputType()
export class CreateSubscriptionCategoryInput {
  @Field()
  @IsString()
  @Length(1, 30)
  code!: string;

  @Field()
  @IsString()
  @Length(1, 75)
  displayName!: string;

  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  uiSortOrder?: number;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
