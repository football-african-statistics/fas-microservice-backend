import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { IsUniqueExceptSelf } from '@fas/helpers';
import { ContinentOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/continent.orm-entity';

@InputType()
export class UpdateContinentInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @IsUniqueExceptSelf(ContinentOrmEntity, 'name', 'id', {
    message: 'Continent name already exists',
  })
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  @IsUniqueExceptSelf(ContinentOrmEntity, 'code', 'id', {
    message: 'Continent code already exists',
  })
  code?: string;
}
