import { InputType, Field, ID, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateMatchLineupInput } from './create-match-lineup.input';

@InputType()
export class UpdateMatchLineupInput extends PartialType(CreateMatchLineupInput) {
  @Field(() => ID)
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
