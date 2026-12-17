import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * FP-71: tag match events with the ingestion document that created them so
 * re-approval is idempotent and cannot emit duplicate goal notifications.
 * Manually created events keep source_document_id = NULL.
 */
export class Fp71MatchEventSource20261217000001 implements MigrationInterface {
  name = 'Fp71MatchEventSource20261217000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE match_events ADD COLUMN IF NOT EXISTS source_document_id varchar(36);
      ALTER TABLE match_events ADD COLUMN IF NOT EXISTS source_event_key varchar(80);
      CREATE INDEX IF NOT EXISTS idx_match_events_source_document
        ON match_events(source_document_id);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS idx_match_events_source_document');
    await queryRunner.query('ALTER TABLE match_events DROP COLUMN IF EXISTS source_event_key');
    await queryRunner.query('ALTER TABLE match_events DROP COLUMN IF EXISTS source_document_id');
  }
}
