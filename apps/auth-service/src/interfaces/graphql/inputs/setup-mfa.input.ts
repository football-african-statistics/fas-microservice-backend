import { Field, InputType } from '@nestjs/graphql';
import { IsString } from 'class-validator';

@InputType()
export class SetupMfaInput {
  @Field()
  @IsString()
  accessToken!: string;
}
