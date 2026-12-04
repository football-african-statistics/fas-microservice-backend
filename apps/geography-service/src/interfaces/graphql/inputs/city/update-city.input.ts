import { CreateCityInput } from '@interfaces/graphql/inputs/city/create-city.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class UpdateCityInput extends PartialType(CreateCityInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
