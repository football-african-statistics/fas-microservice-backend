import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { UserScopeType } from '@infrastructure/persistence/postgres/entities/user-scope.orm-entity';

registerEnumType(UserScopeType, {
  name: 'EditorScopeKind',
  description: 'Country or league scope kind',
});

@ObjectType({ description: 'Country or league scope assigned to an internal editor' })
export class EditorScope {
  @Field(() => ID)
  id!: string;

  @Field(() => UserScopeType)
  scopeType!: UserScopeType;

  @Field({ nullable: true, description: 'ISO alpha-2 country code for COUNTRY scopes' })
  countryCode?: string;

  @Field(() => ID, { nullable: true, description: 'Competition UUID for LEAGUE scopes' })
  competitionId?: string;

  @Field()
  assignedBy!: string;

  @Field()
  assignedAt!: Date;
}

@ObjectType({ description: 'Editorial access currently granted to a user' })
export class UserEditorAccessType {
  @Field(() => ID)
  userId!: string;

  @Field({ nullable: true, description: 'Email address of the account' })
  email?: string;

  @Field(() => [String])
  roles!: string[];

  @Field(() => [EditorScope])
  scopes!: EditorScope[];
}
