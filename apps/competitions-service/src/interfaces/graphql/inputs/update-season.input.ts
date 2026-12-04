import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateSeasonInput } from './create-season.input';

@InputType()
export class UpdateSeasonInput extends PartialType(CreateSeasonInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
