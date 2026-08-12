import { registerEnumType } from '@nestjs/graphql';

export enum DocumentStatus {
  UPLOADED = 'UPLOADED',
  PROCESSING = 'PROCESSING',
  EXTRACTED = 'EXTRACTED',
  REVIEW = 'REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(DocumentStatus, {
  name: 'DocumentStatus',
  description: 'Lifecycle status of an ingestion document',
});
