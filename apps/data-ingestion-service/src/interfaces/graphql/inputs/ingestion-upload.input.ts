import { InputType, Field } from '@nestjs/graphql';
import { DocumentType } from '@domain/enums';
import { IsDataURI, IsEnum, IsString, IsArray, ArrayMinSize } from 'class-validator';

@InputType()
export class IngestionUploadInput {
  @Field(() => DocumentType)
  @IsEnum(DocumentType)
  documentType!: DocumentType;

  @Field({ description: 'Original filename (e.g. "squad_list.pdf")' })
  @IsString()
  filename!: string;

  @Field(() => [String], {
    description:
      'Array of Data URIs: data:<contentType>;base64,<content>. Multiple files for multi-page documents.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsDataURI({ each: true })
  files!: string[];
}
