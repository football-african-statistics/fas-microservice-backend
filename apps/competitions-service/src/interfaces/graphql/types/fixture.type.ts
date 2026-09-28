import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';
import { DateOnly } from '@fas/shared';

@ObjectType({ description: 'Fixture (matchday) entity' })
@Directive('@key(fields: "id")')
export class FixtureType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Stage ID' })
  stageId!: string;

  @Field(() => Int, { description: 'Matchday number' })
  matchdayNumber!: number;

  @Field({ nullable: true, description: 'Human-readable label (e.g. Jornada 1)' })
  label?: string;

  @Field(() => DateOnly, {
    nullable: true,
    description: 'Scheduled date for the matchday (YYYY-MM-DD)',
  })
  scheduledDate?: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
