import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Continent grouping for countries' })
export class ContinentType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Continent name (e.g. Africa, Europe)' })
  name!: string;

  @Field({ description: 'Continent code (e.g. AF, EU, AS)' })
  code!: string;

  @Field({ description: 'Continent slug' })
  slug!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;
}
