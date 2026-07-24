import { CreateCoachAttributeScoreInput } from '@interfaces/graphql/inputs/create-coach-attribute-score.input';
import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class UpdateCoachAttributeScoreInput extends PartialType(CreateCoachAttributeScoreInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
