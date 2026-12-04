import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreatePlayerInput } from './create-player.input';

@InputType()
export class UpdatePlayerInput extends PartialType(CreatePlayerInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
