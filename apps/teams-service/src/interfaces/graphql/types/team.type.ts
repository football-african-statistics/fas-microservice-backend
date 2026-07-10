import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Football team entity' })
export class TeamType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Team name' })
  name!: string;

  @Field({ description: 'Federation ID' })
  federationId!: string;

  @Field({ nullable: true, description: 'Team logo URL' })
  logoUrl?: string;

  @Field({ description: 'Whether this is a national team' })
  isNationalTeam!: boolean;

  @Field({ description: 'Team gender category' })
  teamGender!: string;

  @Field({ description: 'URL-friendly slug' })
  slug!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
