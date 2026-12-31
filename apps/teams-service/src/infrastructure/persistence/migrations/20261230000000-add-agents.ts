import { MigrationInterface, QueryRunner } from 'typeorm';

/** FP-79: read model for licensed FIFA agents by country and licence status. */
export class AddAgents20261230000000 implements MigrationInterface {
  name = 'AddAgents20261230000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS agents (
        agent_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(150) NOT NULL,
        license_number VARCHAR(50) NOT NULL,
        license_status VARCHAR(20) NOT NULL DEFAULT 'LICENSED',
        company VARCHAR(150),
        nationality VARCHAR(2) NOT NULL,
        country_code VARCHAR(2) NOT NULL,
        contact_email VARCHAR(150),
        contact_phone VARCHAR(30),
        source_document_id VARCHAR(36),
        user_id VARCHAR,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_agents_license_number ON agents(license_number);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_agents_country_code ON agents(country_code);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_agents_license_status ON agents(license_status);`,
    );
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_agents_name ON agents(name);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS agents;`);
  }
}
