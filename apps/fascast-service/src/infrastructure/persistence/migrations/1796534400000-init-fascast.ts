import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema inicial de FASCAST. Se ejecuta automáticamente en producción
 * (migrationsRun con NODE_ENV=production) y manualmente en desarrollo si se
 * desactiva synchronize.
 */
export class InitFascast1796534400000 implements MigrationInterface {
  name = 'InitFascast1796534400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE fascast_status AS ENUM ('DRAFT','PUBLISHED','ARCHIVED');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE fascast_language AS ENUM ('ES','EN','FR','PT','AR');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE fascast_episode_format AS ENUM
          ('NEWS_ROUNDUP','ANALYSIS','INTERVIEW','PREVIEW','DEBATE','SPECIAL');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE fascast_episode_category AS ENUM
          ('GENERAL','CAF','NATIONAL_TEAMS','CLUB_FOOTBALL','TRANSFERS','WOMEN','YOUTH','STATISTICS');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE fascast_related_entity_type AS ENUM
          ('COMPETITION','TEAM','MATCH','COUNTRY','PLAYER');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fascast_podcasts (
        podcast_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(200) NOT NULL,
        slug VARCHAR(220) NOT NULL UNIQUE,
        description TEXT,
        cover_key VARCHAR(500),
        language fascast_language NOT NULL DEFAULT 'ES',
        status fascast_status NOT NULL DEFAULT 'DRAFT',
        author_user_id VARCHAR,
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fascast_podcasts_status ON fascast_podcasts(status);`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fascast_episodes (
        episode_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        podcast_id UUID NOT NULL REFERENCES fascast_podcasts(podcast_id) ON DELETE CASCADE,
        number INT NOT NULL,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        format fascast_episode_format NOT NULL DEFAULT 'NEWS_ROUNDUP',
        category fascast_episode_category NOT NULL DEFAULT 'GENERAL',
        language fascast_language NOT NULL DEFAULT 'ES',
        recorded_on DATE,
        season VARCHAR(9) NOT NULL,
        duration_seconds INT,
        status fascast_status NOT NULL DEFAULT 'DRAFT',
        audio_key VARCHAR(500),
        audio_content_type VARCHAR(100),
        video_key VARCHAR(500),
        video_content_type VARCHAR(100),
        cover_key VARCHAR(500),
        related_entity_type fascast_related_entity_type,
        related_entity_id UUID,
        author_user_id VARCHAR,
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT uq_fascast_podcast_number UNIQUE (podcast_id, number)
      );
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fascast_episodes_podcast ON fascast_episodes(podcast_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fascast_episodes_category ON fascast_episodes(category);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fascast_episodes_status ON fascast_episodes(status);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fascast_episodes_season ON fascast_episodes(season);`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fascast_episodes_published_at
       ON fascast_episodes(published_at);`,
    );

    // Pódcast principal publicado: necesario para crear el primer episodio
    // sin depender de una llamada admin.
    await queryRunner.query(`
      INSERT INTO fascast_podcasts (title, slug, description, language, status, published_at)
      VALUES (
        'FASCAST',
        'fascast',
        'El pódcast de FAS: resultados, campeones y líderes de liga del fútbol africano.',
        'ES',
        'PUBLISHED',
        now()
      )
      ON CONFLICT (slug) DO NOTHING;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fascast_episodes;`);
    await queryRunner.query(`DROP TABLE IF EXISTS fascast_podcasts;`);
    await queryRunner.query(`DROP TYPE IF EXISTS fascast_related_entity_type;`);
    await queryRunner.query(`DROP TYPE IF EXISTS fascast_episode_category;`);
    await queryRunner.query(`DROP TYPE IF EXISTS fascast_episode_format;`);
    await queryRunner.query(`DROP TYPE IF EXISTS fascast_language;`);
    await queryRunner.query(`DROP TYPE IF EXISTS fascast_status;`);
  }
}
