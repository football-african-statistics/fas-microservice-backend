import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';
import { EventType } from '@fas/shared';

@ObjectType({ description: 'Match event entity (goals, cards, substitutions)' })
@Directive('@key(fields: "id")')
export class MatchEventType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Match ID' })
  matchId!: string;

  @Field(() => EventType, { description: 'Event type' })
  eventType!: EventType;

  @Field(() => Int, { description: 'Minute of the event' })
  minute!: number;

  @Field(() => Int, { nullable: true, description: 'Added/injury time minutes' })
  addedTime?: number;

  @Field({ nullable: true, description: 'Player ID' })
  playerId?: string;

  @Field({ nullable: true, description: 'Secondary player ID (assist or substituted)' })
  secondaryPlayerId?: string;

  @Field({ description: 'Team ID' })
  teamId!: string;

  @Field({ nullable: true, description: 'Additional notes' })
  notes?: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
