import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateCompetitionInput } from './create-competition.input';

@InputType()
export class UpdateCompetitionInput extends PartialType(CreateCompetitionInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
