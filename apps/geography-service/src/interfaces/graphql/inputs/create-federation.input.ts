import { IsUnique, ValueExistsValidator } from '@fas/helpers';
import { ConfederationOrmEntity } from '../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { AssociationOrmEntity } from '../../../infrastructure/persistence/postgres/entities/association.orm.entity';
import { FederationOrmEntity } from '../../../infrastructure/persistence/postgres/entities/federation.orm-entity';
import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsNotEmpty, IsUUID, Length, Validate } from 'class-validator';

@InputType()
export class CreateFederationInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @Length(1, 120)
  @IsUnique(FederationOrmEntity, 'name', { message: 'Federation name already exists' })
  name!: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @Length(1, 15)
  @IsUnique(FederationOrmEntity, 'code', { message: 'Federation code already exists' })
  code!: string;

  @Field()
  @IsUUID()
  @Validate(ValueExistsValidator, [ConfederationOrmEntity], {
    message: 'The confederation does not exist',
  })
  confederationId!: string;

  @Field()
  @IsUUID()
  @Validate(ValueExistsValidator, [AssociationOrmEntity], {
    message: 'The association does not exist',
  })
  associationId!: string;

  @Field({ description: 'ISO 3166-1 alpha-3 country code (e.g. CMR, NGA)' })
  @IsString()
  @Length(2, 3)
  @IsUnique(FederationOrmEntity, 'countryCode', { message: 'Country code already exists' })
  countryCode!: string;
}
