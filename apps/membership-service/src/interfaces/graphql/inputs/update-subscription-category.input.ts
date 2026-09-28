import { InputType, Field, ID, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateSubscriptionCategoryInput } from './create-subscription-category.input';

@InputType()
export class UpdateSubscriptionCategoryInput extends PartialType(CreateSubscriptionCategoryInput) {
  @Field(() => ID)
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
