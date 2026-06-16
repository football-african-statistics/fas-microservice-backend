import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class UpdateCountryInput {
  @Field({ nullable: true })
  name?: string;

  @Field({ nullable: true })
  isoCode?: string;

  @Field({ nullable: true })
  flagEmoji?: string;

  @Field({ nullable: true })
  cafMember?: boolean;
}
