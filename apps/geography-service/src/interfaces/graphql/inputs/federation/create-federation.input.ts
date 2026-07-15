import { IsUnique, ValueExistsValidator } from '@fas/helpers';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';
import { CountryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/country.orm-entity';
import { FederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/federation.orm-entity';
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

  @Field()
  @IsUUID()
  @Validate(ValueExistsValidator, [CountryOrmEntity], {
    message: 'The country does not exist',
  })
  countryId!: string;
}
