import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DocumentType } from '@domain/enums';
import { DocumentStatus } from '@domain/enums';

/**
 * Tracks the lifecycle of an uploaded document through the OCR pipeline.
 * States: UPLOADED → PROCESSING → EXTRACTED → REVIEW → APPROVED → REJECTED
 */
@Entity('ingestion_documents')
export class IngestionDocumentOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'document_id' })
  id!: string;

  @Column({ type: 'enum', enum: DocumentType, name: 'document_type' })
  documentType!: DocumentType;

  @Column({ length: 500, name: 's3_key' })
  s3Key!: string;

  @Column({ length: 255, name: 'original_filename' })
  originalFilename!: string;

  @Column({ length: 50, name: 'content_type' })
  contentType!: string;

  @Column({ type: 'enum', enum: DocumentStatus, default: DocumentStatus.UPLOADED })
  status!: DocumentStatus;

  @Column({ name: 'uploaded_by', nullable: true, comment: 'Email or userId of uploader' })
  uploadedBy?: string;

  @Column({ type: 'text', name: 'ocr_raw_text', nullable: true, comment: 'Markdown from MinerU' })
  ocrRawText?: string;

  @Column({
    type: 'jsonb',
    name: 'extracted_data',
    nullable: true,
    comment: 'Structured JSON from LLM',
  })
  extractedData?: Record<string, any>;

  @Column({ type: 'text', name: 'extraction_prompt', nullable: true })
  extractionPrompt?: string;

  @Column({ name: 'mineru_task_id', nullable: true })
  mineruTaskId?: string;

  @Column({ type: 'text', name: 'review_notes', nullable: true })
  reviewNotes?: string;

  @Column({ name: 'reviewed_by', nullable: true })
  reviewedBy?: string;

  @Column({ type: 'timestamptz', name: 'reviewed_at', nullable: true })
  reviewedAt?: Date;

  @Column({ type: 'text', name: 'error_message', nullable: true })
  errorMessage?: string;

  @Column({
    name: 'target_entity_id',
    nullable: true,
    comment: 'ID of created entity after approval',
  })
  targetEntityId?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
