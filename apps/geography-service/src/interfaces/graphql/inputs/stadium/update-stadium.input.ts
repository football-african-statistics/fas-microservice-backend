import { InputType, Field, Int } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, IsUUID, IsInt, Min, Length } from 'class-validator';
import { IsUniqueExceptSelf } from '@fas/helpers';
import { StadiumOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/stadium.orm-entity';

@InputType()
export class UpdateStadiumInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 150)
  @IsUniqueExceptSelf(StadiumOrmEntity, 'name', 'id', { message: 'Stadium name already exists' })
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  cityId?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  capacity?: number;
}
