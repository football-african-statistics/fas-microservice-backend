import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class CreateCountryInput {
  @Field()
  name!: string;

  @Field()
  isoCode!: string;

  @Field({ nullable: true })
  flagEmoji?: string;

  @Field({ defaultValue: false })
  cafMember!: boolean;
}
