import { InputType, Field, ID, PartialType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';
import { CreateFeaturedCountryInput } from './create-featured-country.input';

@InputType()
export class UpdateFeaturedCountryInput extends PartialType(CreateFeaturedCountryInput) {
  @Field(() => ID)
  @IsUUID()
  id!: string;
}
