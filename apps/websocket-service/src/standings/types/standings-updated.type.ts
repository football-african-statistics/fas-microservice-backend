import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class StandingsUpdated {
  @Field(() => ID)
  stageId!: string;

  @Field(() => ID, { nullable: true })
  competitionId?: string;

  @Field(() => ID, { nullable: true })
  seasonId?: string;

  @Field({ nullable: true })
  updatedAt?: string;
}
