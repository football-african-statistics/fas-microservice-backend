import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateCoachTacticalAttributeInput } from './create-coach-tactical-attribute.input';

@InputType()
export class UpdateCoachTacticalAttributeInput extends PartialType(CreateCoachTacticalAttributeInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
