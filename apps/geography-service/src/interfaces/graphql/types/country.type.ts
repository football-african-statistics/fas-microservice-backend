import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class CountryType {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field()
  isoCode!: string;

  @Field({ nullable: true })
  flagEmoji?: string;

  @Field()
  cafMember!: boolean;
}
