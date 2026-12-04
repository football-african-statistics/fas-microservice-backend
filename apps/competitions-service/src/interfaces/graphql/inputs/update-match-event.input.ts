import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateMatchEventInput } from './create-match-event.input';

@InputType()
export class UpdateMatchEventInput extends PartialType(CreateMatchEventInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
