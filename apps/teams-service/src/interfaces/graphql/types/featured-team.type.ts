import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Featured team entry' })
export class FeaturedTeamType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Team ID' })
  teamId!: string;

  @Field({ description: 'Confederation ID' })
  confederationId!: string;

  @Field({ nullable: true, description: 'Reason for being featured' })
  featuredReason?: string;

  @Field({ description: 'Start date' })
  startDate!: Date;

  @Field({ nullable: true, description: 'End date' })
  endDate?: Date;

  @Field({ description: 'Whether currently active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
