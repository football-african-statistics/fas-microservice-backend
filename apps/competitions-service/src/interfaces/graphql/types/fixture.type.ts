import { ObjectType, Field, ID, Int, Directive } from '@nestjs/graphql';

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

  @Field({ nullable: true, description: 'Scheduled date for the matchday' })
  scheduledDate?: Date;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
