import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsString } from 'class-validator';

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
