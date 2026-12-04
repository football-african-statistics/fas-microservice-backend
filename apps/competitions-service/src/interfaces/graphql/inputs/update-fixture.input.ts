import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateFixtureInput } from './create-fixture.input';

@InputType()
export class UpdateFixtureInput extends PartialType(CreateFixtureInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
