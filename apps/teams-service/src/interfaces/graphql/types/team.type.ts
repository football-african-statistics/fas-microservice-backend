import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';
import { TeamGender } from '@fas/shared';

@ObjectType({ description: 'Football team entity' })
@Directive('@key(fields: "id")')
export class TeamType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Team name' })
  name!: string;

  @Field({ description: 'Federation ID' })
  federationId!: string;

  @Field({
    nullable: true,
    description: 'ISO 3166-1 alpha-2 country code (resolved from the federation during ingestion)',
  })
  countryCode?: string;

  @Field({
    nullable: true,
    description: 'Cognito sub of the account that manages this team (null if unlinked)',
  })
  userId?: string;

  @Field({ nullable: true, description: 'Team logo URL' })
  logoUrl?: string;

  @Field({ description: 'Whether this is a national team' })
  isNationalTeam!: boolean;

  @Field(() => Int, { nullable: true, description: "National team's FIFA ranking position" })
  fifaRanking?: number;

  @Field(() => TeamGender, { description: 'Team gender category' })
  teamGender!: TeamGender;

  @Field({ description: 'URL-friendly slug' })
  slug!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
