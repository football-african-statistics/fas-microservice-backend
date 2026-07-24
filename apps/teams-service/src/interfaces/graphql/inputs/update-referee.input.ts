import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateRefereeInput } from './create-referee.input';

@InputType()
export class UpdateRefereeInput extends PartialType(CreateRefereeInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
