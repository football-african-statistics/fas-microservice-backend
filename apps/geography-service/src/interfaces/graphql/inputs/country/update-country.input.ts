import { InputType, Field } from '@nestjs/graphql';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Validate,
} from 'class-validator';
import { IsUniqueExceptSelf, ValueExistsValidator } from '@fas/helpers';
import { CountryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/country.orm-entity';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';

@InputType()
export class UpdateCountryInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @IsUniqueExceptSelf(CountryOrmEntity, 'name', 'id', { message: 'Country name already exists' })
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  @IsUniqueExceptSelf(CountryOrmEntity, 'isoCode', 'id', { message: 'ISO code already exists' })
  isoCode?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  cafMember?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  @Validate(ValueExistsValidator, [ContinentOrmEntity], {
    message: 'The continent does not exist',
  })
  continentId?: string;
}
