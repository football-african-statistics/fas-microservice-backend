import { ObjectType, Field, ID } from '@nestjs/graphql';
import { CountryType } from './country.type';

@ObjectType({ description: 'City within a country' })
export class CityType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'City name' })
  name!: string;

  @Field(() => CountryType, { nullable: true, description: 'Country this city belongs to' })
  country?: CountryType;

  @Field({ description: 'URL-friendly slug' })
  slug!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;
}
