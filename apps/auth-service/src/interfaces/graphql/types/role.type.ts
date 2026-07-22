import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType({ description: 'Platform role' })
export class RoleType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Role code (e.g. SUPER_ADMIN, CLUB_ADMIN)' })
  code!: string;

  @Field({ description: 'Role display name' })
  name!: string;

  @Field({ nullable: true, description: 'Role description' })
  description?: string;

  @Field({ description: 'Whether the role is active' })
  isActive!: boolean;
}
