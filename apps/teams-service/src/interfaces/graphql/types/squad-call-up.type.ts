import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'A player included in a national-team call-up' })
export class SquadCallUpPlayerType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'Player ID (teams service)' })
  playerId!: string;

  @Field(() => Int, { nullable: true, description: 'Shirt number for this call-up' })
  shirtNumber?: number;

  @Field({ description: 'Whether the player is the captain of this call-up' })
  isCaptain!: boolean;
}

@ObjectType({ description: 'A curated national-team call-up (convocatoria)' })
export class SquadCallUpType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID, { description: 'National team ID' })
  teamId!: string;

  @Field({ description: 'Call-up title' })
  title!: string;

  @Field({ nullable: true, description: 'Competition this call-up is for' })
  competition?: string;

  @Field({ nullable: true, description: 'Window start date' })
  windowStart?: Date;

  @Field({ nullable: true, description: 'Window end date' })
  windowEnd?: Date;

  @Field({ description: 'Status: DRAFT | PUBLISHED' })
  status!: string;

  @Field({ nullable: true, description: 'When the call-up was published' })
  publishedAt?: Date;

  @Field(() => [SquadCallUpPlayerType], { description: 'Called-up players' })
  players!: SquadCallUpPlayerType[];

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
