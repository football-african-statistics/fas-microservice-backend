import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

@InputType()
export class RefreshTokenInput {
  @Field({ description: 'Cognito username or user email' })
  @IsEmail()
  email!: string;

  @Field({ description: 'Cognito refresh token' })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
