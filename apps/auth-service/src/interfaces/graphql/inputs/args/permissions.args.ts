import { ArgsType, Field } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';

@ArgsType()
export class PermissionsArgs {
  @Field({ nullable: true, description: 'Role code to get permissions for (e.g. CLUB_ADMIN). If omitted, returns all roles with their permissions.' })
  @IsString()
  @IsOptional()
  roleCode?: string;
}
