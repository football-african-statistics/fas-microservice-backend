import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."news_category_enum" AS ENUM('TRANSFER_ZONE', 'CUP', 'STATISTICS', 'NATIONAL_TEAM', 'RESULTS', 'CAF', 'GENERAL')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."news_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "news" ("news_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(200) NOT NULL, "slug" text, "summary" character varying(500), "body" text NOT NULL, "cover_image_url" character varying(500), "category" "public"."news_category_enum" NOT NULL DEFAULT 'GENERAL', "status" "public"."news_status_enum" NOT NULL DEFAULT 'DRAFT', "related_entity_type" character varying(20), "related_entity_id" character varying, "author_user_id" character varying, "published_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_313a1b4b0d8af7de07bfb46b6cb" PRIMARY KEY ("news_id")); COMMENT ON COLUMN "news"."summary" IS 'Short teaser shown in listings'; COMMENT ON COLUMN "news"."body" IS 'Full article body (HTML/markdown)'; COMMENT ON COLUMN "news"."category" IS 'Site section tab the article belongs to'; COMMENT ON COLUMN "news"."status" IS 'Publication lifecycle state'; COMMENT ON COLUMN "news"."related_entity_type" IS 'PLAYER | TEAM | MATCH | COMPETITION — the kind of entity this news links to'; COMMENT ON COLUMN "news"."related_entity_id" IS 'Cross-service UUID of the related entity (resolved by the frontend)'; COMMENT ON COLUMN "news"."author_user_id" IS 'Cognito sub of the editor who authored the article'; COMMENT ON COLUMN "news"."published_at" IS 'When the article was published (null while DRAFT)'`,
    );
    await queryRunner.query(`CREATE INDEX "idx_news_category" ON "news" ("category") `);
    await queryRunner.query(`CREATE INDEX "idx_news_status" ON "news" ("status") `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_news_status"`);
    await queryRunner.query(`DROP INDEX "public"."idx_news_category"`);
    await queryRunner.query(`DROP TABLE "news"`);
    await queryRunner.query(`DROP TYPE "public"."news_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."news_category_enum"`);
  }
}
