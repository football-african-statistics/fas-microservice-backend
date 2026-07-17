import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Football confederation (e.g. CAF, UEFA, CONMEBOL)' })
export class ConfederationType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Confederation name' })
  name!: string;

  @Field({ description: 'Confederation acronym (e.g. CAF)' })
  acronym!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;
}
