import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateCoachInput } from './create-coach.input';

@InputType()
export class UpdateCoachInput extends PartialType(CreateCoachInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
