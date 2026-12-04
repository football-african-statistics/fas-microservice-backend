import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Role with its assigned permissions' })
export class RolePermissionsType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Role code (e.g. SUPER_ADMIN, CLUB_ADMIN)' })
  code!: string;

  @Field({ description: 'Role display name' })
  name!: string;

  @Field({ nullable: true, description: 'Role description' })
  description?: string;

  @Field(() => [String], { description: 'List of permission codes assigned to this role' })
  permissions!: string[];
}
