import { Field, ID, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsUUID, Matches, ValidateIf } from 'class-validator';
import { UserScopeType } from '@infrastructure/persistence/postgres/entities/user-scope.orm-entity';

@InputType()
export class AssignEditorScopeInput {
  @Field(() => ID)
  @IsUUID()
  userId!: string;

  @Field(() => UserScopeType)
  @IsEnum(UserScopeType)
  scopeType!: UserScopeType;

  @Field({ nullable: true, description: 'Required for COUNTRY scopes (ISO alpha-2)' })
  @ValidateIf((o) => o.scopeType === UserScopeType.COUNTRY)
  @Matches(/^[A-Za-z]{2}$/)
  countryCode?: string;

  @Field(() => ID, { nullable: true, description: 'Required for LEAGUE scopes' })
  @ValidateIf((o) => o.scopeType === UserScopeType.LEAGUE)
  @IsUUID()
  competitionId?: string;
}

@InputType()
export class RevokeEditorScopeInput {
  @Field(() => ID)
  @IsUUID()
  userId!: string;

  @Field(() => ID)
  @IsUUID()
  scopeId!: string;
}
