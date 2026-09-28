import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';
import { DateOnly } from '@fas/shared';

@ObjectType({ description: 'Football season entity' })
@Directive('@key(fields: "id")')
export class SeasonType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Unique season code' })
  code!: string;

  @Field({ description: 'Season name' })
  name!: string;

  @Field(() => DateOnly, { description: 'Season start date (YYYY-MM-DD)' })
  startDate!: string;

  @Field(() => DateOnly, { description: 'Season end date (YYYY-MM-DD)' })
  endDate!: string;

  @Field({ description: 'Whether the season is active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
