import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

@ObjectType({ description: 'Football competition entity' })
@Directive('@key(fields: "id")')
export class CompetitionType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Season ID' })
  seasonId!: string;

  @Field({ description: 'Competition name' })
  name!: string;

  @Field({ description: 'Unique competition code' })
  code!: string;

  @Field({ description: 'Type: LEAGUE | CUP | HYBRID' })
  competitionType!: string;

  @Field(() => Int, { description: 'Division tier: 1 = top division, 2 = second, ...' })
  divisionLevel!: number;

  @Field({ nullable: true, description: 'ISO country code or null for international' })
  countryCode?: string;

  @Field({ nullable: true, description: 'Federation ID' })
  federationId?: string;

  @Field({ description: 'Gender category: MASCULINE | FEMININE | MIXED' })
  gender!: string;

  @Field({ description: 'Whether the competition is active' })
  isActive!: boolean;

  @Field({ nullable: true, description: 'Competition logo URL' })
  logoUrl?: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
