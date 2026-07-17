import { CreateAssociationInput } from '@interfaces/graphql/inputs/association/create-association.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class UpdateAssociationInput extends PartialType(CreateAssociationInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
