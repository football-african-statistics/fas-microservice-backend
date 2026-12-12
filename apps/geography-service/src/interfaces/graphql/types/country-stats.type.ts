import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Country statistics read model (Mongo projection)' })
export class CountryStatsType {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field({ description: 'ISO 3166-1 alpha-2 code' })
  isoCode!: string;

  @Field({ nullable: true })
  flagUrl?: string;

  @Field()
  cafMember!: boolean;

  @Field()
  continentCode!: string;

  @Field({ nullable: true })
  slug?: string;

  @Field(() => Int, {
    nullable: true,
    description: 'Registered team rows for the country (coverage is incomplete)',
  })
  totalClubs?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: 'Player rows with a country code (coverage is incomplete)',
  })
  totalPlayers?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: 'Curated division levels for the country (null = not available yet)',
  })
  totalDivisions?: number | null;

  @Field(() => Int, {
    nullable: true,
    description: "Clubs in the men's top-division league (null = unknown)",
  })
  topDivisionClubs?: number | null;
}
