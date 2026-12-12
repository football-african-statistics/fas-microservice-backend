import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { CountryType } from './country.type';
import { CountryStatsType } from './country-stats.type';

@ObjectType({ description: 'Country featured on the public home page' })
export class FeaturedCountryType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'Featured country id' })
  countryId!: string;

  @Field(() => CountryType, { nullable: true, description: 'Country details for admin' })
  country?: CountryType;

  @Field(() => CountryStatsType, {
    nullable: true,
    description: 'CountryStats projection used by the public home/map',
  })
  countryStats?: CountryStatsType;

  @Field({ nullable: true, description: 'Editorial reason for being featured' })
  featuredReason?: string;

  @Field(() => Int, { description: 'Display order in the home section' })
  displayOrder!: number;

  @Field({ description: 'Whether currently active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
