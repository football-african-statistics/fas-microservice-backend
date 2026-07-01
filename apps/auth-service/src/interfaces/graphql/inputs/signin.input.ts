import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsString } from 'class-validator';
import { SignInCredentials } from '../../../domain/ports/interfaces';

@InputType()
export class SignInInput implements SignInCredentials {
  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  password!: string;
}
