import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Country stats for the continent map view' })
export class CountryStatsType {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field()
  isoCode!: string;

  @Field()
  flagUrl!: string;

  @Field()
  cafMember!: boolean;

  @Field()
  continentCode!: string;

  @Field()
  slug!: string;

  @Field(() => Int)
  totalClubs!: number;

  @Field(() => Int)
  totalPlayers!: number;

  @Field(() => Int)
  totalDivisions!: number;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;
}
