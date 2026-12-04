import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateMatchInput } from './create-match.input';

@InputType()
export class UpdateMatchInput extends PartialType(CreateMatchInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
