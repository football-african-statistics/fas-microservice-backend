import { IsUniqueExceptSelf } from '@fas/helpers/src/validators/is-unique-except-self.validator';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';
import { InputType, Field } from '@nestjs/graphql';
import { IsNotEmpty, IsString, Length, Validate, ValidationArguments } from 'class-validator';

@InputType()
export class CreateContinentInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @Validate(IsUniqueExceptSelf, [ContinentOrmEntity, 'slug', 'id'], {
    message: ({ property }: ValidationArguments) => `${property} already exists`,
  })
  name!: string;

  @Field()
  @IsString()
  @Length(2, 2)
  @IsNotEmpty()
  code!: string;
}
