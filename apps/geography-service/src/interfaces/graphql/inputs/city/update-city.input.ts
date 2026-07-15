import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { IsUniqueExceptSelf } from '@fas/helpers';
import { CityOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/city.orm-entity';

@InputType()
export class UpdateCityInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  @IsUniqueExceptSelf(CityOrmEntity, 'name', 'id', { message: 'City name already exists' })
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  countryId?: string;
}
