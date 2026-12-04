import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Coach tactical attribute catalog entry' })
export class CoachTacticalAttributeType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Unique attribute code' })
  code!: string;

  @Field({ description: 'Display name' })
  displayName!: string;

  @Field({ nullable: true, description: 'Attribute description' })
  description?: string;

  @Field({ description: 'Whether attribute is active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
