import { ObjectType, Field } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';
import { DocumentType } from '@domain/enums';
import { DocumentStatus } from '@domain/enums';
import { AvStatus } from '@fas/shared';

@ObjectType()
export class IngestionDocument {
  @Field() id!: string;
  @Field(() => DocumentType) documentType!: DocumentType;
  @Field() originalFilename!: string;
  @Field(() => DocumentStatus) status!: DocumentStatus;
  @Field(() => AvStatus, { description: 'Estado del escaneo antivirus' }) avStatus!: AvStatus;
  @Field({ nullable: true }) avSignature?: string;
  @Field({ nullable: true, description: 'Short-lived presigned URL of the original uploaded file' })
  originalUrl?: string;
  @Field(() => [String], {
    nullable: true,
    description: 'Short-lived presigned URLs of the additional pages (multi-file uploads)',
  })
  additionalFileUrls?: string[];
  @Field({ nullable: true }) ocrRawText?: string;
  @Field(() => GraphQLJSON, { nullable: true }) extractedData?: Record<string, any>;
  @Field({ nullable: true }) errorMessage?: string;
  @Field({ nullable: true }) reviewedBy?: string;
  @Field({ nullable: true }) reviewNotes?: string;
  @Field({
    nullable: true,
    description: 'ID of the entity created when this document was approved',
  })
  targetEntityId?: string;
  @Field({ nullable: true, description: 'Display label of the linked entity' })
  targetEntityLabel?: string;
  @Field() createdAt!: Date;
  @Field() updatedAt!: Date;
}
