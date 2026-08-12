import { InputType, Field, ID } from '@nestjs/graphql';
import { IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class IngestionProcessInput {
  @Field(() => ID)
  @IsUUID()
  @IsNotEmpty()
  documentId!: string;
}
