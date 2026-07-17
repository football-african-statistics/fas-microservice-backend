import { CreateCountryInput } from '@interfaces/graphql/inputs/country/create-country.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsUUID
} from 'class-validator';


@InputType()
export class UpdateCountryInput extends PartialType(CreateCountryInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
