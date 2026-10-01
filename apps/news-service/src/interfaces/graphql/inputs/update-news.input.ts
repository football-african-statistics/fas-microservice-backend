import { InputType, Field, PartialType } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { CreateNewsInput } from './create-news.input';

@InputType()
export class UpdateNewsInput extends PartialType(CreateNewsInput) {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  id!: string;
}
