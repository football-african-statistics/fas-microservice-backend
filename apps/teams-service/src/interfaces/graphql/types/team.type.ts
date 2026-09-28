import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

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
    description: 'Cognito sub of the account that manages this team (null if unlinked)',
  })
  userId?: string;

  @Field({ nullable: true, description: 'Team logo URL' })
  logoUrl?: string;

  @Field({ description: 'Whether this is a national team' })
  isNationalTeam!: boolean;

  @Field(() => Int, { nullable: true, description: "National team's FIFA ranking position" })
  fifaRanking?: number;

  @Field({ description: 'Team gender category' })
  teamGender!: string;

  @Field({ description: 'URL-friendly slug' })
  slug!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
