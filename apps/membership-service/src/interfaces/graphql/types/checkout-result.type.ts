import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType()
export class CheckoutResultType {
  @Field()
  invoiceNumber!: string;

  @Field()
  status!: string;

  @Field({ nullable: true, description: 'URL to redirect user for 3DS or crypto wallet' })
  redirectUrl?: string;

  @Field()
  message!: string;
}
