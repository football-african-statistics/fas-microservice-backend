import { MigrationInterface, QueryRunner } from 'typeorm';

/** Adds the ACADEMY document type to the ingestion document enum. */
export class AddIngestionAcademyDocumentType20261210001000 implements MigrationInterface {
  name = 'AddIngestionAcademyDocumentType20261210001000';
  transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'ingestion_documents_document_type_enum'
            AND n.nspname = current_schema()
        ) THEN
          ALTER TYPE ingestion_documents_document_type_enum ADD VALUE IF NOT EXISTS 'ACADEMY';
        END IF;
      END $$;
    `);
  }

  public async down(): Promise<void> {
    // PostgreSQL does not support removing a single enum value safely.
  }
}
