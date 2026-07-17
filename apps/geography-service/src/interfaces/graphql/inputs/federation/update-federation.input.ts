import { CreateFederationInput } from '@interfaces/graphql/inputs/federation/create-federation.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class UpdateFederationInput extends PartialType(CreateFederationInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
