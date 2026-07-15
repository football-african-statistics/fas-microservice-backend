import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsUUID, Length, Validate } from 'class-validator';
import { IsUnique, ValueExistsValidator } from '@fas/helpers';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';

@InputType()
export class CreateAssociationInput {
  @Field()
  @IsString()
  @Length(1, 120)
  @IsUnique(AssociationOrmEntity, 'name', { message: 'Association name already exists' })
  name!: string;

  @Field()
  @IsString()
  @Length(1, 10)
  @IsUnique(AssociationOrmEntity, 'code', { message: 'Association code already exists' })
  code!: string;

  @Field()
  @IsUUID()
  @Validate(ValueExistsValidator, [ConfederationOrmEntity], {
    message: 'The confederation does not exist',
  })
  confederationId!: string;
}
