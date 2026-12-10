import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the terminal FAILED state to the ingestion enum.
 *
 * FAILED means a technical OCR/LLM failure after all BullMQ retries.
 * POOR_QUALITY remains reserved for documents that cannot be read reliably.
 * The migration is intentionally idempotent because development environments
 * may have been synchronized by TypeORM before this file existed.
 */
export class AddIngestionFailedStatus1796850000000 implements MigrationInterface {
  name = 'AddIngestionFailedStatus1796850000000';
  // ALTER TYPE ... ADD VALUE cannot run inside a PostgreSQL transaction block.
  transaction = false;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ingestion_documents_status_enum') THEN
          ALTER TYPE ingestion_documents_status_enum ADD VALUE IF NOT EXISTS 'FAILED';
        END IF;
      END $$;
    `);
  }

  public async down(): Promise<void> {
    // PostgreSQL does not support removing a single enum value safely.
    // Downgrading requires rebuilding the enum and remapping FAILED rows.
  }
}
