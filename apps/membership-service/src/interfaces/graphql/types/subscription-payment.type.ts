import { ObjectType, Field, ID, Float } from '@nestjs/graphql';

@ObjectType({ description: 'Payment record for a subscription' })
export class SubscriptionPaymentType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Subscription ID' })
  subscriptionId!: string;

  @Field(() => Float, { description: 'Payment amount' })
  amount!: number;

  @Field({ description: 'Currency code (EUR, USD, XAF)' })
  currency!: string;

  @Field({ description: 'Payment gateway used' })
  paymentGateway!: string;

  @Field({ description: 'Own invoice number (present from PENDING)' })
  invoiceNumber!: string;

  @Field({
    nullable: true,
    description: 'External transaction ID from gateway (set on confirmation)',
  })
  gatewayTxId?: string;

  @Field({ description: 'Payment status (SUCCESSFUL, FAILED, PENDING, REFUNDED)' })
  paymentStatus!: string;

  @Field({ description: 'Payment date' })
  paymentDate!: Date;

  @Field({ nullable: true, description: 'Invoice download URL' })
  invoiceUrl?: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
