import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { UserScopeType } from '@infrastructure/persistence/postgres/entities/user-scope.orm-entity';

@InputType()
export class AdminUpdateUserInput {
  @Field(() => ID)
  @IsUUID()
  userId!: string;

  @Field({ nullable: true, description: 'New password; leave empty to keep the current one' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  roleCode?: string;

  @Field(() => UserScopeType, { nullable: true })
  @IsOptional()
  scopeType?: UserScopeType;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  countryCode?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  competitionId?: string;
}
