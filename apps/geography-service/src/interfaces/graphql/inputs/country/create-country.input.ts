import { IsUnique, ValueExistsValidator } from '@fas/helpers';
import { ContinentOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/continent.orm-entity';
import { CountryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/country.orm-entity';
import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsBoolean, Length, IsNotEmpty, IsUUID, Validate } from 'class-validator';

@InputType()
export class CreateCountryInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  @Validate(ValueExistsValidator, [ContinentOrmEntity], {
    message: 'The continent does not exist',
  })
  continentId!: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @IsUnique(CountryOrmEntity, 'name', { message: 'Country name already exists' })
  name!: string;

  @Field()
  @IsString()
  @Length(2, 2)
  @IsUnique(CountryOrmEntity, 'isoCode', { message: 'ISO code already exists' })
  isoCode!: string;

  @Field({ defaultValue: false })
  @IsBoolean()
  cafMember!: boolean;
}
