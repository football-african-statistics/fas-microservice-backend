import { CreateConfederationInput } from '@interfaces/graphql/inputs/confederation/create-confederation.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class UpdateConfederationInput extends PartialType(CreateConfederationInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
