import { Field, InputType } from '@nestjs/graphql';
import { IsString } from 'class-validator';

@InputType()
export class VerifyMfaSetupInput {
  @Field()
  @IsString()
  accessToken!: string;

  @Field()
  @IsString()
  code!: string;
}
