import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';
import { CompetitionType as CompetitionTypeEnum, TeamGender } from '@fas/shared';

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

  @Field(() => CompetitionTypeEnum, { description: 'Competition structure' })
  competitionType!: CompetitionTypeEnum;

  @Field(() => Int, { description: 'Division tier: 1 = top division, 2 = second, ...' })
  divisionLevel!: number;

  @Field({ nullable: true, description: 'ISO country code or null for international' })
  countryCode?: string;

  @Field({ nullable: true, description: 'Federation ID' })
  federationId?: string;

  @Field(() => TeamGender, { description: 'Gender category' })
  gender!: TeamGender;

  @Field({ description: 'Whether the competition is active' })
  isActive!: boolean;

  @Field({ nullable: true, description: 'Competition logo URL' })
  logoUrl?: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
