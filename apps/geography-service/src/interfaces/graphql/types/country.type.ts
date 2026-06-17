import { ObjectType, Field, ID } from '@nestjs/graphql';
import { ContinentType } from './continent.type';

@ObjectType({ description: 'African country tracked by the FAS platform' })
export class CountryType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Official country name' })
  name!: string;

  @Field({ description: 'ISO 3166-1 alpha-2 code (e.g. CM, NG, EG)' })
  isoCode!: string;

  @Field({ nullable: true, description: 'Country flag emoji' })
  flagEmoji?: string;

  @Field({ description: 'Whether the country is a CAF confederation member' })
  cafMember!: boolean;

  @Field(() => ContinentType, { nullable: true, description: 'Continent this country belongs to' })
  continent?: ContinentType;
}
