import { ObjectType, Field, ID } from '@nestjs/graphql';
import { DateOnly } from '@fas/shared';

@ObjectType({ description: 'International cap of a player (from OCR CVs)' })
export class PlayerInternationalCapType {
  @Field(() => ID)
  id!: string;

  @Field(() => DateOnly, { nullable: true, description: 'Match date (YYYY-MM-DD)' })
  date?: string;

  @Field(() => ID, { description: "The player's national team (Team FK)" })
  teamId!: string;

  @Field(() => ID, { nullable: true, description: 'Opponent team (Team FK)' })
  opponentTeamId?: string;

  @Field({ nullable: true, description: 'Competition name' })
  competition?: string;
}
