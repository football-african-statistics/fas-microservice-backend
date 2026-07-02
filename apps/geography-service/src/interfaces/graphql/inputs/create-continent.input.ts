import { IsUnique } from '@fas/helpers';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';
import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsString, Length } from 'class-validator';

@InputType()
export class CreateContinentInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @IsUnique(ContinentOrmEntity, 'name', { message: 'Continent name already exists' })
  name!: string;

  @Field()
  @IsString()
  @Length(2, 2)
  @IsNotEmpty()
  @IsUnique(ContinentOrmEntity, 'code', { message: 'Continent code already exists' })
  code!: string;
}
