import { InputType, Field } from '@nestjs/graphql';
import { IsString, Length } from 'class-validator';

@InputType()
export class CreateConfederationInput {
  @Field()
  @IsString()
  @Length(1, 100)
  name!: string;

  @Field()
  @IsString()
  @Length(1, 10)
  acronym!: string;
}
