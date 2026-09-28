import { Field, InputType } from '@nestjs/graphql';
import { IsString, MinLength } from 'class-validator';

@InputType()
export class ChangePasswordInput {
  @Field({ description: 'Access token of the authenticated user' })
  @IsString()
  accessToken!: string;

  @Field({ description: 'Current password' })
  @IsString()
  previousPassword!: string;

  @Field({ description: 'New password (min 8 chars)' })
  @IsString()
  @MinLength(8)
  newPassword!: string;
}
