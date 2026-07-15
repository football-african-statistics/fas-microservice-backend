import { IsUnique } from '@fas/helpers';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsNotEmpty, Length } from 'class-validator';

@InputType()
export class CreateConfederationInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  @IsUnique(ConfederationOrmEntity, 'name', { message: 'Confederation name already exists' })
  name!: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @Length(1, 10)
  @IsUnique(ConfederationOrmEntity, 'acronym', { message: 'Acronym already exists' })
  acronym!: string;
}
