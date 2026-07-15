import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsUUID, Length, Validate } from 'class-validator';
import { IsUnique, ValueExistsValidator } from '@fas/helpers';
import { CountryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/country.orm-entity';
import { CityOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/city.orm-entity';

@InputType()
export class CreateCityInput {
  @Field()
  @IsString()
  @Length(1, 100)
  @IsUnique(CityOrmEntity, 'name', { message: 'City name already exists' })
  name!: string;

  @Field()
  @IsUUID()
  @Validate(ValueExistsValidator, [CountryOrmEntity], { message: 'The country does not exist' })
  countryId!: string;
}
