import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

@ObjectType({ description: 'A knockout tie within a cup bracket' })
@Directive('@key(fields: "id")')
export class BracketTieType {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  stageId!: string;

  @Field(() => Int, { description: '1 = first round, increasing toward the final' })
  round!: number;

  @Field({ description: 'Human round label (Final, Semi-final, ...)' })
  roundName!: string;

  @Field(() => Int, { description: 'Position within the round (0-based)' })
  orderInRound!: number;

  @Field(() => Int, { description: 'Legs: 1 (single) or 2 (home-and-away)' })
  legs!: number;

  @Field(() => ID, { nullable: true })
  homeTeamId?: string;

  @Field(() => ID, { nullable: true })
  awayTeamId?: string;

  @Field(() => ID, { nullable: true, description: 'Winner (advances to the next tie)' })
  winnerTeamId?: string;

  @Field(() => ID, { nullable: true, description: 'Tie the winner advances to' })
  nextTieId?: string;

  @Field({ nullable: true, description: 'HOME | AWAY slot in the next tie' })
  nextSlot?: string;
}
