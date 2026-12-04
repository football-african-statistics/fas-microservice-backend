import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsString, MinLength } from 'class-validator';

@InputType()
export class ForgotPasswordConfirmInput {
  @Field()
  @IsEmail()
  email!: string;

  @Field()
  @IsString()
  code!: string;

  @Field()
  @IsString()
  @MinLength(8)
  newPassword!: string;
}
