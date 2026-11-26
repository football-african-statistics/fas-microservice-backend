import { InputType, Field, ID } from '@nestjs/graphql';
import { DocumentType } from '@domain/enums';
import { IsEnum, IsNotEmpty, IsUUID } from 'class-validator';

@InputType()
export class ReclassifyDocumentInput {
  @Field(() => ID)
  @IsUUID()
  @IsNotEmpty()
  documentId!: string;

  @Field(() => DocumentType)
  @IsEnum(DocumentType)
  @IsNotEmpty()
  documentType!: DocumentType;
}
