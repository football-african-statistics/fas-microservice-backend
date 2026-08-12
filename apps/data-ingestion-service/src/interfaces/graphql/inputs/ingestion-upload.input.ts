import { InputType, Field } from '@nestjs/graphql';
import { DocumentType } from '@domain/enums';
import { IsDataURI, IsEnum, IsString } from 'class-validator';

@InputType()
export class IngestionUploadInput {
  @Field(() => DocumentType)
  @IsEnum(DocumentType)
  documentType!: DocumentType;

  @Field({ description: 'Original filename (e.g. "squad_list.pdf")' })
  @IsString()
  filename!: string;

  @Field({ description: 'Data URI: data:<contentType>;base64,<content>' })
  @IsDataURI()
  file!: string;
}
