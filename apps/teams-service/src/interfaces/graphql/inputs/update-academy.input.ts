import { InputType, Field, ID, Int, PartialType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';
import { CreateAcademyInput } from './create-academy.input';

@InputType()
export class UpdateAcademyInput extends PartialType(CreateAcademyInput) {
  @Field(() => ID)
  @IsUUID()
  id!: string;
}
