import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateCoachHistoryInput } from './create-coach-history.input';

@InputType()
export class UpdateCoachHistoryInput extends PartialType(CreateCoachHistoryInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
