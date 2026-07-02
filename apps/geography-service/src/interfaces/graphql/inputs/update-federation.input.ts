import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { IsUniqueExceptSelf } from '@fas/helpers';
import { FederationOrmEntity } from '../../../infrastructure/persistence/postgres/entities/federation.orm-entity';

@InputType()
export class UpdateFederationInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  @IsUniqueExceptSelf(FederationOrmEntity, 'name', 'id', {
    message: 'Federation name already exists',
  })
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  confederationId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(2, 3)
  @IsUniqueExceptSelf(FederationOrmEntity, 'countryCode', 'id', {
    message: 'Country code already exists',
  })
  countryCode?: string;
}
