import { InputType, Field, Float } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsBoolean, IsNumber, Length, Min } from 'class-validator';

@InputType()
export class CreateSubscriptionPlanInput {
  @Field()
  @IsUUID()
  categoryId!: string;

  @Field()
  @IsString()
  @Length(1, 30)
  code!: string;

  @Field()
  @IsString()
  @Length(1, 50)
  name!: string;

  @Field(() => Float)
  @IsNumber()
  @Min(0)
  priceAnnual!: number;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  requiresVerification?: boolean;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  hasContactAccess?: boolean;

  @Field({ nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  hasTransferAccess?: boolean;
}
