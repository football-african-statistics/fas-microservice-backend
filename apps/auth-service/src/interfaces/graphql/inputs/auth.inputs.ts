import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsString, MinLength } from 'class-validator';

@InputType()
export class SignUpInput {
  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  @MinLength(8)
  password!: string;

  @Field({ description: 'Phone number in E.164 format (e.g. +237612345678)' })
  @IsString()
  phone!: string;

  @Field()
  @IsString()
  role!: string;
}

@InputType()
export class SignInInput {
  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  password!: string;
}

@InputType()
export class ConfirmSignUpInput {
  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  code!: string;
}

@InputType()
export class VerifyMfaInput {
  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  code!: string;

  @Field()
  @IsString()
  session!: string;
}

@InputType()
export class SetupMfaInput {
  @Field()
  @IsString()
  accessToken!: string;
}

@InputType()
export class VerifyMfaSetupInput {
  @Field()
  @IsString()
  accessToken!: string;

  @Field()
  @IsString()
  code!: string;
}
