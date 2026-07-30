import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType({ description: 'Football season entity' })
@Directive('@key(fields: "id")')
export class SeasonType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Unique season code' })
  code!: string;

  @Field({ description: 'Season name' })
  name!: string;

  @Field({ description: 'Season start date' })
  startDate!: Date;

  @Field({ description: 'Season end date' })
  endDate!: Date;

  @Field({ description: 'Whether the season is active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
