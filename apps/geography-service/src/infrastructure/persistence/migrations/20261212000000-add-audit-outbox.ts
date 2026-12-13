import { MigrationInterface, QueryRunner } from 'typeorm';

/** FP-69: durable local outbox for editorial audit events. */
export class AddAuditOutbox20261212000000 implements MigrationInterface {
  name = 'AddAuditOutbox20261212000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS audit_outbox (
        event_id uuid PRIMARY KEY,
        payload_json jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        published_at timestamptz,
        attempts integer NOT NULL DEFAULT 0,
        next_attempt_at timestamptz,
        last_error text
      );
      CREATE INDEX IF NOT EXISTS idx_audit_outbox_pending
        ON audit_outbox(published_at, next_attempt_at);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS audit_outbox;');
  }
}
