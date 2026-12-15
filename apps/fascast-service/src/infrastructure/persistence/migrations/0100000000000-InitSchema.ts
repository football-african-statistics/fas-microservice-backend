import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_reference_audit_related_entity_type_enum" AS ENUM('COMPETITION', 'TEAM', 'MATCH', 'COUNTRY', 'PLAYER')`,
    );
    await queryRunner.query(
      `CREATE TABLE "fascast_reference_audit" ("audit_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "episode_id" character varying NOT NULL, "related_entity_type" "public"."fascast_reference_audit_related_entity_type_enum" NOT NULL, "related_entity_id" character varying NOT NULL, "status" character varying(24) NOT NULL, "details" text, "checked_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2dccf01a159d2cb9d90020f79f6" PRIMARY KEY ("audit_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_fascast_reference_audit_episode" ON "fascast_reference_audit" ("episode_id", "checked_at") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_podcasts_language_enum" AS ENUM('ES', 'EN', 'FR', 'PT', 'AR')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_podcasts_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "fascast_podcasts" ("podcast_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(200) NOT NULL, "slug" character varying(220) NOT NULL, "description" text, "cover_key" character varying(500), "language" "public"."fascast_podcasts_language_enum" NOT NULL DEFAULT 'ES', "status" "public"."fascast_podcasts_status_enum" NOT NULL DEFAULT 'DRAFT', "author_user_id" character varying, "published_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9a74b6a20e75c3b34a6f985f4d7" PRIMARY KEY ("podcast_id")); COMMENT ON COLUMN "fascast_podcasts"."author_user_id" IS 'Cognito sub del editor'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "idx_fascast_podcasts_slug" ON "fascast_podcasts" ("slug") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_fascast_podcasts_status" ON "fascast_podcasts" ("status") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_episodes_format_enum" AS ENUM('NEWS_ROUNDUP', 'ANALYSIS', 'INTERVIEW', 'PREVIEW', 'DEBATE', 'SPECIAL')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_episodes_category_enum" AS ENUM('GENERAL', 'CAF', 'NATIONAL_TEAMS', 'CLUB_FOOTBALL', 'TRANSFERS', 'WOMEN', 'YOUTH', 'STATISTICS')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_episodes_language_enum" AS ENUM('ES', 'EN', 'FR', 'PT', 'AR')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_episodes_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fascast_episodes_related_entity_type_enum" AS ENUM('COMPETITION', 'TEAM', 'MATCH', 'COUNTRY', 'PLAYER')`,
    );
    await queryRunner.query(
      `CREATE TABLE "fascast_episodes" ("episode_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "podcast_id" uuid NOT NULL, "number" integer NOT NULL, "title" character varying(200) NOT NULL, "description" text, "format" "public"."fascast_episodes_format_enum" NOT NULL DEFAULT 'NEWS_ROUNDUP', "category" "public"."fascast_episodes_category_enum" NOT NULL DEFAULT 'GENERAL', "language" "public"."fascast_episodes_language_enum" NOT NULL DEFAULT 'ES', "recorded_on" date, "season" character varying(9) NOT NULL, "duration_seconds" integer, "status" "public"."fascast_episodes_status_enum" NOT NULL DEFAULT 'DRAFT', "audio_key" character varying(500), "audio_content_type" character varying(100), "video_key" character varying(500), "video_content_type" character varying(100), "cover_key" character varying(500), "related_entity_type" "public"."fascast_episodes_related_entity_type_enum", "related_entity_id" character varying, "author_user_id" character varying, "published_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_415e72bdd55468d853ada2ea1cb" PRIMARY KEY ("episode_id")); COMMENT ON COLUMN "fascast_episodes"."number" IS 'Número de episodio dentro del pódcast'; COMMENT ON COLUMN "fascast_episodes"."season" IS 'Temporada de fútbol agosto-julio, p. ej. 2025-26'; COMMENT ON COLUMN "fascast_episodes"."author_user_id" IS 'Cognito sub del editor'`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_fascast_episodes_podcast" ON "fascast_episodes" ("podcast_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_fascast_episodes_category" ON "fascast_episodes" ("category") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_fascast_episodes_season" ON "fascast_episodes" ("season") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_fascast_episodes_status" ON "fascast_episodes" ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_fascast_episodes_published_at" ON "fascast_episodes" ("published_at") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_bac257ae32a9d73480d9d68872" ON "fascast_episodes" ("podcast_id", "number") `,
    );
    await queryRunner.query(
      `ALTER TABLE "fascast_episodes" ADD CONSTRAINT "FK_511622505ca8eec9783749f5aa6" FOREIGN KEY ("podcast_id") REFERENCES "fascast_podcasts"("podcast_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "fascast_episodes" DROP CONSTRAINT "FK_511622505ca8eec9783749f5aa6"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_bac257ae32a9d73480d9d68872"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_episodes_published_at"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_episodes_status"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_episodes_season"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_episodes_category"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_episodes_podcast"`);
    await queryRunner.query(`DROP TABLE "fascast_episodes"`);
    await queryRunner.query(`DROP TYPE "public"."fascast_episodes_related_entity_type_enum"`);
    await queryRunner.query(`DROP TYPE "public"."fascast_episodes_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."fascast_episodes_language_enum"`);
    await queryRunner.query(`DROP TYPE "public"."fascast_episodes_category_enum"`);
    await queryRunner.query(`DROP TYPE "public"."fascast_episodes_format_enum"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_podcasts_status"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_podcasts_slug"`);
    await queryRunner.query(`DROP TABLE "fascast_podcasts"`);
    await queryRunner.query(`DROP TYPE "public"."fascast_podcasts_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."fascast_podcasts_language_enum"`);
    await queryRunner.query(`DROP INDEX "public"."idx_fascast_reference_audit_episode"`);
    await queryRunner.query(`DROP TABLE "fascast_reference_audit"`);
    await queryRunner.query(
      `DROP TYPE "public"."fascast_reference_audit_related_entity_type_enum"`,
    );
  }
}
