import { InputType, Field, Int, Float } from '@nestjs/graphql';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  IsNumber,
  Min,
  Max,
  Length,
  Validate,
} from 'class-validator';
import { IsUnique, ValueExistsValidator } from '@fas/helpers';
import { StadiumOrmEntity } from '@infrastructure/persistence/postgres/entities/stadium.orm-entity';
import { CityOrmEntity } from '@infrastructure/persistence/postgres/entities/city.orm-entity';

@InputType()
export class CreateStadiumInput {
  @Field()
  @IsString()
  @Length(1, 150)
  @IsUnique(StadiumOrmEntity, 'name', { message: 'Stadium name already exists' })
  name!: string;

  @Field()
  @IsUUID()
  @Validate(ValueExistsValidator, [CityOrmEntity], { message: 'The city does not exist' })
  cityId!: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  capacity?: number;

  @Field(() => Float, { nullable: true, description: 'Latitude in decimal degrees (WGS84)' })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @Field(() => Float, { nullable: true, description: 'Longitude in decimal degrees (WGS84)' })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;
}
