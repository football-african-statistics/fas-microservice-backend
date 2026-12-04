import { InputType, Field } from '@nestjs/graphql';
import { IsUUID, IsDate, IsOptional, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';

@InputType()
export class CreateUserSubscriptionInput {
  @Field()
  @IsUUID()
  userId!: string;

  @Field()
  @IsUUID()
  planId!: string;

  @Field({ description: 'Subscription start (DateTime, ISO-8601)' })
  @IsDate()
  @Type(() => Date)
  startDate!: Date;

  @Field({ description: 'Subscription end (DateTime, ISO-8601)' })
  @IsDate()
  @Type(() => Date)
  endDate!: Date;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;
}
