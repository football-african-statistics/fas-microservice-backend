import { ObjectType, Field, Float } from '@nestjs/graphql';

@ObjectType()
export class PaymentStatusType {
  @Field()
  invoiceNumber!: string;

  @Field()
  paymentStatus!: string;

  @Field()
  subscriptionStatus!: string;

  @Field(() => Float)
  amount!: number;

  @Field()
  currency!: string;

  @Field()
  paymentDate!: Date;
}
