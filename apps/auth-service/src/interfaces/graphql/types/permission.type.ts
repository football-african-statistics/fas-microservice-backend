import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Granular permission' })
export class PermissionType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Permission code (e.g. players:write, matches:live)' })
  code!: string;

  @Field({ description: 'Module this permission belongs to' })
  module!: string;

  @Field({ nullable: true, description: 'Permission description' })
  description?: string;
}
