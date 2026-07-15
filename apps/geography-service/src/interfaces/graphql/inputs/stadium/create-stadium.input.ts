import { InputType, Field, Int } from '@nestjs/graphql';
import { IsString, IsUUID, IsOptional, IsInt, Min, Length, Validate } from 'class-validator';
import { IsUnique, ValueExistsValidator } from '@fas/helpers';
import { CityOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/city.orm-entity';
import { StadiumOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/stadium.orm-entity';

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
}
