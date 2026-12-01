import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

@InputType()
export class RefreshTokenInput {
  @Field({ description: 'Cognito username or user email' })
  @IsEmail()
  email!: string;

  @Field({ description: 'Cognito refresh token' })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;

  /** Cognito Username (the `sub` claim). Required for SECRET_HASH when the
   * pool stores a generated UUID as Username instead of the email. */
  @Field(() => String, { nullable: true, description: 'Cognito username (sub claim)' })
  @IsString()
  @IsOptional()
  username?: string;
}
