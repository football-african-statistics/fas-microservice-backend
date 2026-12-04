import { InputType, Field } from '@nestjs/graphql';
import { IsUUID, IsString, IsEmail, IsOptional, IsIn, Length } from 'class-validator';

@InputType()
export class CheckoutSubscriptionInput {
  @Field()
  @IsUUID()
  planId!: string;

  @Field({ description: 'MONTHLY or ANNUAL' })
  @IsString()
  @IsIn(['MONTHLY', 'ANNUAL'])
  billingPeriod!: string;

  @Field()
  @IsString()
  @IsIn(['BASIC_CARD', 'CRYPTO_IN'])
  paymentMethod!: string;

  @Field()
  @IsString()
  firstName!: string;

  @Field()
  @IsString()
  lastName!: string;

  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  phone!: string;

  @Field()
  @IsString()
  ip!: string;

  @Field()
  @IsString()
  city!: string;

  @Field()
  @IsString()
  state!: string;

  @Field()
  @IsString()
  @Length(1, 45)
  street1!: string;

  @Field({ description: '2-letter country code (e.g. US, CM, FR)' })
  @IsString()
  @Length(2, 2)
  country!: string;

  @Field()
  @IsString()
  postalCode!: string;

  // Card-specific (required when paymentMethod = BASIC_CARD)
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  cardNumber?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  expMonth?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  expYear?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  cvv?: string;

  // Crypto-specific (required when paymentMethod = CRYPTO_IN)
  @Field({ nullable: true, description: 'USDT_ERC20, TRX_USDT_S2UZ, USDC_ERC20' })
  @IsOptional()
  @IsString()
  cryptoCurrency?: string;
}
