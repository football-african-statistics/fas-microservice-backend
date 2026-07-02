import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsUUID, Length, Validate } from 'class-validator';
import { ValueExistsValidator } from '@fas/helpers';
import { ConfederationOrmEntity } from '../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';

@InputType()
export class CreateFederationInput {
  @Field()
  @IsString()
  @Length(1, 120)
  name!: string;

  @Field()
  @IsUUID()
  @Validate(ValueExistsValidator, [ConfederationOrmEntity], {
    message: 'The confederation does not exist',
  })
  confederationId!: string;

  @Field({ description: 'ISO 3166-1 alpha-3 country code (e.g. CMR, NGA)' })
  @IsString()
  @Length(2, 3)
  countryCode!: string;
}
