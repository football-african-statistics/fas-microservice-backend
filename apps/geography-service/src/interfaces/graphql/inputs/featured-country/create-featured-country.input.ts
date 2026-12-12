import { InputType, Field, Int } from '@nestjs/graphql';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

@InputType()
export class CreateFeaturedCountryInput {
  @Field({ description: 'Country to feature' })
  @IsUUID()
  countryId!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  featuredReason?: string;

  @Field(() => Int, { nullable: true, defaultValue: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
