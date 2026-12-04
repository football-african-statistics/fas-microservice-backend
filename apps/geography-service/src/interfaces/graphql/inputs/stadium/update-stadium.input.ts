import { CreateStadiumInput } from '@interfaces/graphql/inputs/stadium/create-stadium.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class UpdateStadiumInput extends PartialType(CreateStadiumInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

}
