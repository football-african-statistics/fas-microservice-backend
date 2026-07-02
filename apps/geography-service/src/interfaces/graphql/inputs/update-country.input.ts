import { InputType, Field } from '@nestjs/graphql';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { IsUniqueExceptSelf } from '@fas/helpers';
import { CountryOrmEntity } from '../../../infrastructure/persistence/postgres/entities/country.orm-entity';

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
  continentId?: string;
}
