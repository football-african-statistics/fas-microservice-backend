import { CreateCountryInput } from '@interfaces/graphql/inputs/create-country.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsUUID, IsNotEmpty } from 'class-validator';

@InputType()
export class UpdateCountryInput extends PartialType(CreateCountryInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id?: string;
}
