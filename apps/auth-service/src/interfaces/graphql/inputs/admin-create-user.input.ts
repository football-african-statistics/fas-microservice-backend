import { Field, ID, InputType } from '@nestjs/graphql';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { UserScopeType } from '@infrastructure/persistence/postgres/entities/user-scope.orm-entity';

@InputType()
export class AdminCreateUserInput {
  @Field()
  @IsEmail()
  email!: string;

  @Field({ description: 'Initial password for the new account' })
  @IsString()
  @MinLength(8)
  password!: string;

  @Field()
  @IsString()
  roleCode!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  firstName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  lastName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  phone?: string;

  @Field(() => UserScopeType, {
    nullable: true,
    description: 'Optional editorial scope to assign in the same operation',
  })
  @IsOptional()
  @ValidateIf((o) => o.scopeType === UserScopeType.COUNTRY)
  scopeType?: UserScopeType;

  @Field({ nullable: true })
  @ValidateIf((o) => o.scopeType === UserScopeType.COUNTRY)
  @Matches(/^[A-Za-z]{2}$/)
  countryCode?: string;

  @Field(() => ID, { nullable: true })
  @ValidateIf((o) => o.scopeType === UserScopeType.LEAGUE)
  @IsUUID()
  competitionId?: string;
}
