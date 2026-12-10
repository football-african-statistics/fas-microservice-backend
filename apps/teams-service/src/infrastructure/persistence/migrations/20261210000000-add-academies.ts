import { MigrationInterface, QueryRunner } from 'typeorm';

/** Creates the academy domain, separate from clubs/teams. */
export class AddAcademies20261210000000 implements MigrationInterface {
  name = 'AddAcademies20261210000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS academies (
        academy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(150) NOT NULL,
        country_code VARCHAR(2) NOT NULL,
        federation_id UUID,
        city VARCHAR(120),
        founded INT,
        founder VARCHAR(150),
        website VARCHAR(255),
        gender VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN',
        age_groups INT[] NOT NULL DEFAULT '{}',
        description TEXT,
        logo_url VARCHAR(255),
        senior_team_id UUID REFERENCES teams(team_id) ON DELETE SET NULL,
        source_document_id VARCHAR(36),
        user_id VARCHAR,
        slug TEXT NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_academies_slug ON academies(slug);`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_academies_name_country
         ON academies(lower(name), country_code);`,
    );
    // The slug is generated from name + country, so homonymous academies in
    // different countries do not collide.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_academies_country ON academies(country_code);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_academies_federation ON academies(federation_id);`,
    );
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_academies_name ON academies(name);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS academies;`);
  }
}
