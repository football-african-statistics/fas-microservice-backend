import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateStageInput } from './create-stage.input';

@InputType()
export class UpdateStageInput extends PartialType(CreateStageInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
