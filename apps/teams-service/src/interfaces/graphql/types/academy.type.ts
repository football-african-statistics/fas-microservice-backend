import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { TeamType } from './team.type';

@ObjectType({ description: 'Youth football academy / development institution' })
export class AcademyType {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field({ description: 'ISO 3166-1 alpha-2 country code' })
  countryCode!: string;

  @Field({ nullable: true })
  federationId?: string;

  @Field({ nullable: true })
  city?: string;

  @Field(() => Int, { nullable: true })
  founded?: number;

  @Field({ nullable: true })
  founder?: string;

  @Field({ nullable: true })
  website?: string;

  @Field({ description: 'MALE, FEMALE, MIXED or UNKNOWN' })
  gender!: string;

  @Field(() => [Int])
  ageGroups!: number[];

  @Field({ nullable: true })
  description?: string;

  @Field({ nullable: true })
  logoUrl?: string;

  @Field({ nullable: true, description: 'Linked senior team id, when the academy has one' })
  seniorTeamId?: string;

  @Field(() => TeamType, { nullable: true, description: 'Linked senior team, when available' })
  seniorTeam?: TeamType;

  @Field({ nullable: true })
  userId?: string;

  @Field()
  slug!: string;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
