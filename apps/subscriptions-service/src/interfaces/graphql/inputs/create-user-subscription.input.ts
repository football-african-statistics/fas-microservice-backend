import { InputType, Field } from '@nestjs/graphql';
import { IsUUID, IsString, IsOptional, IsBoolean } from 'class-validator';

@InputType()
export class CreateUserSubscriptionInput {
  @Field()
  @IsUUID()
  userId!: string;

  @Field()
  @IsUUID()
  planId!: string;

  @Field({ description: 'ISO date string for start' })
  @IsString()
  startDate!: string;

  @Field({ description: 'ISO date string for end' })
  @IsString()
  endDate!: string;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;
}
