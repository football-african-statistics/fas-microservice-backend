import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'International cap of a player (from OCR CVs)' })
export class PlayerInternationalCapType {
  @Field(() => ID)
  id!: string;

  @Field(() => Date, { nullable: true, description: 'Match date (or year)' })
  date?: Date;

  @Field(() => ID, { description: "The player's national team (Team FK)" })
  teamId!: string;

  @Field(() => ID, { nullable: true, description: 'Opponent team (Team FK)' })
  opponentTeamId?: string;

  @Field({ nullable: true, description: 'Competition name' })
  competition?: string;
}
