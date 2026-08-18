import { ObjectType, Field } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';
import { DocumentType } from '@domain/enums';
import { DocumentStatus } from '@domain/enums';

@ObjectType()
export class IngestionDocument {
  @Field() id!: string;
  @Field(() => DocumentType) documentType!: DocumentType;
  @Field() originalFilename!: string;
  @Field(() => DocumentStatus) status!: DocumentStatus;
  @Field({ nullable: true }) ocrRawText?: string;
  @Field(() => GraphQLJSON, { nullable: true }) extractedData?: Record<string, any>;
  @Field({ nullable: true }) errorMessage?: string;
  @Field({ nullable: true }) reviewedBy?: string;
  @Field({ nullable: true }) reviewNotes?: string;
  @Field() createdAt!: Date;
  @Field() updatedAt!: Date;
}
