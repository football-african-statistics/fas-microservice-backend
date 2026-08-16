import { ObjectType, Field, ID } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

@ObjectType()
export class IngestionDocumentProgress {
  @Field(() => ID)
  documentId!: string;

  @Field({ nullable: true })
  documentType?: string;

  @Field()
  status!: string;

  @Field({ nullable: true })
  message?: string;

  @Field({ nullable: true })
  error?: string;

  @Field({ nullable: true })
  ocrRawText?: string;

  @Field(() => GraphQLJSON, { nullable: true })
  extractedData?: Record<string, any>;

  @Field({ nullable: true })
  updatedAt?: string;
}
