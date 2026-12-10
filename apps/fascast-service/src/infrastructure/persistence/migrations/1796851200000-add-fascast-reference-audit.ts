import { MigrationInterface, QueryRunner } from 'typeorm';

/** Audit trail for cross-service references used by FASCAST episodes. */
export class AddFascastReferenceAudit1796851200000 implements MigrationInterface {
  name = 'AddFascastReferenceAudit1796851200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fascast_reference_audit (
        audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        episode_id UUID NOT NULL,
        related_entity_type fascast_related_entity_type NOT NULL,
        related_entity_id UUID NOT NULL,
        status VARCHAR(24) NOT NULL,
        details TEXT,
        checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fascast_reference_audit_episode
        ON fascast_reference_audit(episode_id, checked_at);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fascast_reference_audit;`);
  }
}
