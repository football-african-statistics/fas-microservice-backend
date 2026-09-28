import { InputType, Field, ID, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateRefereeEvaluationInput } from './create-referee-evaluation.input';

@InputType()
export class UpdateRefereeEvaluationInput extends PartialType(CreateRefereeEvaluationInput) {
  @Field(() => ID)
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
