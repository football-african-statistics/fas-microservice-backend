import { ValueExistsValidator } from '@fas/helpers';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';
import { InputType, Field } from '@nestjs/graphql';
import { IsString, IsBoolean, Length, IsNotEmpty, IsUUID, Validate } from 'class-validator';

@InputType()
export class CreateCountryInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  @Validate(ValueExistsValidator, [ContinentOrmEntity], {
    message: 'The continent does not exist',
  })
  continentId!: string;

  @Field()
  @IsString()
  name!: string;

  @Field()
  @IsString()
  @Length(2, 2)
  isoCode!: string;

  @Field({ defaultValue: false })
  @IsBoolean()
  cafMember!: boolean;
}
