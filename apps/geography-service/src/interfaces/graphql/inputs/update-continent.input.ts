import { CreateContinentInput } from '@interfaces/graphql/inputs/create-continent.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class UpdateContinentInput extends PartialType(CreateContinentInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
