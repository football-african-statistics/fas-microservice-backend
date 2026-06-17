import { InputType, Field } from '@nestjs/graphql';
import { IsString, Length } from 'class-validator';

@InputType()
export class CreateContinentInput {
  @Field()
  @IsString()
  name!: string;

  @Field()
  @IsString()
  @Length(2, 2)
  code!: string;
}
