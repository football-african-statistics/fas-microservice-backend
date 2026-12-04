import { InputType, Field, ID, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID, IsOptional, IsBoolean } from 'class-validator';
import { CreateSubscriptionPlanInput } from './create-subscription-plan.input';

@InputType()
export class UpdateSubscriptionPlanInput extends PartialType(CreateSubscriptionPlanInput) {
  @Field(() => ID)
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true, description: 'Activate/deactivate the plan' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
