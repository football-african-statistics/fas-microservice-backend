import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { IsUniqueExceptSelf } from '@fas/helpers';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';

@InputType()
export class UpdateAssociationInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  @IsUniqueExceptSelf(AssociationOrmEntity, 'name', 'id', {
    message: 'Association name already exists',
  })
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 10)
  @IsUniqueExceptSelf(AssociationOrmEntity, 'code', 'id', {
    message: 'Association code already exists',
  })
  code?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  confederationId?: string;
}
