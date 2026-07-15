import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { IsUniqueExceptSelf } from '@fas/helpers';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';

@InputType()
export class UpdateConfederationInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  @IsUniqueExceptSelf(ConfederationOrmEntity, 'name', 'id', {
    message: 'Confederation name already exists',
  })
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 10)
  @IsUniqueExceptSelf(ConfederationOrmEntity, 'acronym', 'id', {
    message: 'Acronym already exists',
  })
  acronym?: string;
}
