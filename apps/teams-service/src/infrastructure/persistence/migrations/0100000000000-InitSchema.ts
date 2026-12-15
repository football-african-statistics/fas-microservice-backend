import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "player_international_caps" ("cap_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "player_id" uuid NOT NULL, "date" date, "team_id" uuid NOT NULL, "opponent_team_id" uuid, "competition" character varying(150), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_cad83c68391daea0a1d3e54eb1a" PRIMARY KEY ("cap_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "player_achievements" ("achievement_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "player_id" uuid NOT NULL, "title" character varying(200) NOT NULL, "achievement_year" integer, "team_id" uuid, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_cd0860cb850166a82093729714e" PRIMARY KEY ("achievement_id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."player_attribute_category_enum" AS ENUM('TECHNICAL', 'FITNESS', 'PSYCHE', 'QUALITY')`,
    );
    await queryRunner.query(
      `CREATE TABLE "player_attribute" ("attribute_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(40) NOT NULL, "display_name" character varying(100) NOT NULL, "category" "public"."player_attribute_category_enum" NOT NULL DEFAULT 'TECHNICAL', "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_0e9d99829173a54174a420b2f88" UNIQUE ("code"), CONSTRAINT "PK_422a9af236c7335906aa208a65e" PRIMARY KEY ("attribute_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "player_attribute_score" ("score_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "player_id" uuid NOT NULL, "attribute_id" uuid NOT NULL, "score_value" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1dbaa345ffd4292f3f00c4a2aa2" PRIMARY KEY ("score_id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."player_position_enum" AS ENUM('GOALKEEPER', 'DEFENDER', 'MIDFIELDER', 'FORWARD')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."player_preferred_foot_enum" AS ENUM('LEFT', 'RIGHT', 'AMBIDEXTROUS')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."player_data_tier_enum" AS ENUM('PUBLIC', 'RESTRICTED', 'CONFIDENTIAL')`,
    );
    await queryRunner.query(
      `CREATE TABLE "player" ("player_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "team_id" uuid, "user_id" character varying, "first_name" character varying(75) NOT NULL, "last_name" character varying(75) NOT NULL, "date_of_birth" date NOT NULL, "nationality" character varying(3) NOT NULL, "country_code" character varying(2), "source_document_id" character varying(36), "position" "public"."player_position_enum" NOT NULL, "shirt_number" integer, "height_cm" integer, "weight_kg" integer, "preferred_foot" "public"."player_preferred_foot_enum" NOT NULL DEFAULT 'RIGHT', "image_key" character varying(512), "email" character varying(150), "phone" character varying(20), "market_value" integer, "is_captain" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "data_tier" "public"."player_data_tier_enum" NOT NULL DEFAULT 'PUBLIC', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_3604cfdbf6a3c85fa5aa2edeae8" PRIMARY KEY ("player_id")); COMMENT ON COLUMN "player"."user_id" IS 'Cognito sub of the account that owns this profile (auth-service users.cognitoSub)'; COMMENT ON COLUMN "player"."market_value" IS 'Estimated market value in EUR (up to ~2.1B)'; COMMENT ON COLUMN "player"."is_captain" IS 'Whether the player is the national-team captain'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_player_team_shirt_number" ON "player" ("team_id", "shirt_number") WHERE "team_id" IS NOT NULL AND "shirt_number" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."teams_team_gender_enum" AS ENUM('MASCULINE', 'FEMININE', 'MIXED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "teams" ("team_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "federation_id" character varying NOT NULL, "user_id" character varying, "name" character varying(100) NOT NULL, "country_code" character varying(2), "source_document_id" character varying(36), "logo_url" character varying(255), "is_national_team" boolean NOT NULL DEFAULT false, "fifa_ranking" integer, "team_gender" "public"."teams_team_gender_enum" NOT NULL DEFAULT 'MASCULINE', "slug" text NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_10ccce4d7d878c221ee7c5c8057" PRIMARY KEY ("team_id")); COMMENT ON COLUMN "teams"."user_id" IS 'Cognito sub of the account that manages this team (auth-service users.cognitoSub)'; COMMENT ON COLUMN "teams"."fifa_ranking" IS 'National team''s FIFA ranking position'`,
    );
    await queryRunner.query(
      `CREATE TABLE "coach_history" ("history_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "coach_id" uuid NOT NULL, "team_name" character varying(100) NOT NULL, "country_code" character varying(3) NOT NULL, "role" character varying(50) NOT NULL DEFAULT 'Head Coach', "start_year" integer NOT NULL, "end_year" integer, "achievement_badge" character varying(100), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e8c072fd5cafb59334fec6ff003" PRIMARY KEY ("history_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "coach" ("coach_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source_document_id" character varying(36), "current_team_id" uuid, "user_id" character varying, "first_name" character varying(75) NOT NULL, "last_name" character varying(75) NOT NULL, "date_of_birth" date NOT NULL, "nationality" character varying(3) NOT NULL, "languages" text array NOT NULL, "license_type" character varying(50) NOT NULL, "contract_until" date, "assistant_name" character varying(150), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_79a8206bc16eaf7ea2b4fc02749" PRIMARY KEY ("coach_id")); COMMENT ON COLUMN "coach"."user_id" IS 'Cognito sub of the account that owns this profile (auth-service users.cognitoSub)'`,
    );
    await queryRunner.query(
      `CREATE TABLE "coach_tactical_attribute" ("attribute_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(30) NOT NULL, "display_name" character varying(100) NOT NULL, "description" text, "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_b1747881ed68ce7b15c10e478bc" UNIQUE ("code"), CONSTRAINT "PK_4aad57fda229e6d1f9f2a0896f3" PRIMARY KEY ("attribute_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "coach_attribute_score" ("score_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "coach_id" uuid NOT NULL, "attribute_id" uuid NOT NULL, "score_value" integer NOT NULL, "evaluation_date" date NOT NULL DEFAULT ('now'::text)::date, "is_current" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f9f8e52a3aed13e8a0593936783" PRIMARY KEY ("score_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "featured_teams" ("featured_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "team_id" uuid NOT NULL, "confederation_id" character varying NOT NULL, "featured_reason" character varying(255), "start_date" date NOT NULL DEFAULT ('now'::text)::date, "end_date" date, "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ab8ad617162e8cd9badf7cc5bbc" PRIMARY KEY ("featured_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "referees" ("referee_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source_document_id" character varying(36), "federation_id" character varying, "user_id" character varying, "first_name" character varying(75) NOT NULL, "last_name" character varying(75) NOT NULL, "date_of_birth" date NOT NULL, "badge_type" character varying(30) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "nationality" character varying(3) NOT NULL, "city" character varying(100) NOT NULL, "is_fifa_badge" boolean NOT NULL DEFAULT false, "referee_division" integer NOT NULL DEFAULT '1', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_be56d85e14cc6c6e7a8b56ae178" PRIMARY KEY ("referee_id")); COMMENT ON COLUMN "referees"."federation_id" IS 'National federation (geography-service UUID). Nullable: e.g. CAF/FIFA referee lists are multi-country and may be registered without a single national federation.'; COMMENT ON COLUMN "referees"."user_id" IS 'Cognito sub of the account that owns this profile (auth-service users.cognitoSub)'`,
    );
    await queryRunner.query(
      `CREATE TABLE "referee_performance_ratings" ("rating_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "referee_id" uuid NOT NULL, "match_id" character varying, "evaluator_id" character varying, "game_control" integer NOT NULL, "rule_application" integer NOT NULL, "positioning" integer NOT NULL, "communication" integer NOT NULL, "overall_score" numeric(4,2) NOT NULL, "physical_condition" integer, "conflicted_decisions" integer NOT NULL DEFAULT '0', "report_notes" text, "data_tier" character varying(20) NOT NULL DEFAULT 'CONFIDENTIAL', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_42b3fc2ebbd60205452a411cd3c" PRIMARY KEY ("rating_id")); COMMENT ON COLUMN "referee_performance_ratings"."match_id" IS 'Match evaluated (cross-service UUID)'; COMMENT ON COLUMN "referee_performance_ratings"."evaluator_id" IS 'Commissioner who issued the report (cross-service user UUID)'; COMMENT ON COLUMN "referee_performance_ratings"."game_control" IS 'Game control score (0-10)'; COMMENT ON COLUMN "referee_performance_ratings"."rule_application" IS 'Rule application score (0-10)'; COMMENT ON COLUMN "referee_performance_ratings"."positioning" IS 'Positioning score (0-10)'; COMMENT ON COLUMN "referee_performance_ratings"."communication" IS 'Communication score (0-10)'; COMMENT ON COLUMN "referee_performance_ratings"."overall_score" IS 'Average of the four qualitative competency scores'; COMMENT ON COLUMN "referee_performance_ratings"."physical_condition" IS 'Physical condition score (0-100), from the base design'; COMMENT ON COLUMN "referee_performance_ratings"."conflicted_decisions" IS 'Count of controversial/overturned decisions reviewed post-video'; COMMENT ON COLUMN "referee_performance_ratings"."data_tier" IS 'Security classification: always CONFIDENTIAL (technical committee only)'`,
    );
    await queryRunner.query(
      `CREATE TABLE "squad_call_up_players" ("call_up_player_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "call_up_id" uuid NOT NULL, "player_id" character varying NOT NULL, "shirt_number" integer, "is_captain" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "uq_call_up_player" UNIQUE ("call_up_id", "player_id"), CONSTRAINT "PK_a8c5150098e35bcfe2ee156defb" PRIMARY KEY ("call_up_player_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "squad_call_ups" ("call_up_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "team_id" character varying NOT NULL, "title" character varying(150) NOT NULL, "competition" character varying(150), "window_start" date, "window_end" date, "status" character varying(20) NOT NULL DEFAULT 'DRAFT', "published_at" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_850b154cc37e75ddac142a06e7f" PRIMARY KEY ("call_up_id")); COMMENT ON COLUMN "squad_call_ups"."title" IS 'e.g. "AFCON 2026 — Final squad"'; COMMENT ON COLUMN "squad_call_ups"."status" IS 'DRAFT | PUBLISHED'`,
    );
    await queryRunner.query(
      `CREATE TABLE "academies" ("academy_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(150) NOT NULL, "country_code" character varying(2) NOT NULL, "federation_id" character varying, "city" character varying(120), "founded" integer, "founder" character varying(150), "website" character varying(255), "gender" character varying(20) NOT NULL DEFAULT 'UNKNOWN', "age_groups" integer array NOT NULL DEFAULT '{}', "description" text, "logo_url" character varying(255), "senior_team_id" uuid, "source_document_id" character varying(36), "user_id" character varying, "slug" text NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_82132dcd4c684f76ab6667c8ca0" PRIMARY KEY ("academy_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_international_caps" ADD CONSTRAINT "FK_17dd89aca948fb61a27a2d700da" FOREIGN KEY ("player_id") REFERENCES "player"("player_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_international_caps" ADD CONSTRAINT "FK_2d530418701080db455bc45a3af" FOREIGN KEY ("team_id") REFERENCES "teams"("team_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_international_caps" ADD CONSTRAINT "FK_3abe70d041bd825d557b52b8755" FOREIGN KEY ("opponent_team_id") REFERENCES "teams"("team_id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_achievements" ADD CONSTRAINT "FK_f2920f54fc3deb17bca1ee25425" FOREIGN KEY ("player_id") REFERENCES "player"("player_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_achievements" ADD CONSTRAINT "FK_a22549c30758068e887fa1d43c3" FOREIGN KEY ("team_id") REFERENCES "teams"("team_id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_attribute_score" ADD CONSTRAINT "FK_2a3f1f6203dbee73b8a1c3fb03b" FOREIGN KEY ("player_id") REFERENCES "player"("player_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_attribute_score" ADD CONSTRAINT "FK_b85851a691b756f9797398470ea" FOREIGN KEY ("attribute_id") REFERENCES "player_attribute"("attribute_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player" ADD CONSTRAINT "FK_9deb77a11ad43ce17975f13dc85" FOREIGN KEY ("team_id") REFERENCES "teams"("team_id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coach_history" ADD CONSTRAINT "FK_4af24c9ce228c7d171a2731f35d" FOREIGN KEY ("coach_id") REFERENCES "coach"("coach_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coach" ADD CONSTRAINT "FK_47269e32be066ad8ca528d97d9c" FOREIGN KEY ("current_team_id") REFERENCES "teams"("team_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coach_attribute_score" ADD CONSTRAINT "FK_1b84b414cb1430b66234a99ec8c" FOREIGN KEY ("coach_id") REFERENCES "coach"("coach_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coach_attribute_score" ADD CONSTRAINT "FK_5658487993591e3dc10b60fb2c5" FOREIGN KEY ("attribute_id") REFERENCES "coach_tactical_attribute"("attribute_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "featured_teams" ADD CONSTRAINT "FK_c95520c5192fcb0e2081917f155" FOREIGN KEY ("team_id") REFERENCES "teams"("team_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "referee_performance_ratings" ADD CONSTRAINT "FK_8389503e7888d18f6742c8d7fde" FOREIGN KEY ("referee_id") REFERENCES "referees"("referee_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "squad_call_up_players" ADD CONSTRAINT "FK_7c0c62126ac563628d5f0ecd872" FOREIGN KEY ("call_up_id") REFERENCES "squad_call_ups"("call_up_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "academies" ADD CONSTRAINT "FK_57682b7391a167084ad39a88537" FOREIGN KEY ("senior_team_id") REFERENCES "teams"("team_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "academies" DROP CONSTRAINT "FK_57682b7391a167084ad39a88537"`,
    );
    await queryRunner.query(
      `ALTER TABLE "squad_call_up_players" DROP CONSTRAINT "FK_7c0c62126ac563628d5f0ecd872"`,
    );
    await queryRunner.query(
      `ALTER TABLE "referee_performance_ratings" DROP CONSTRAINT "FK_8389503e7888d18f6742c8d7fde"`,
    );
    await queryRunner.query(
      `ALTER TABLE "featured_teams" DROP CONSTRAINT "FK_c95520c5192fcb0e2081917f155"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coach_attribute_score" DROP CONSTRAINT "FK_5658487993591e3dc10b60fb2c5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coach_attribute_score" DROP CONSTRAINT "FK_1b84b414cb1430b66234a99ec8c"`,
    );
    await queryRunner.query(`ALTER TABLE "coach" DROP CONSTRAINT "FK_47269e32be066ad8ca528d97d9c"`);
    await queryRunner.query(
      `ALTER TABLE "coach_history" DROP CONSTRAINT "FK_4af24c9ce228c7d171a2731f35d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player" DROP CONSTRAINT "FK_9deb77a11ad43ce17975f13dc85"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_attribute_score" DROP CONSTRAINT "FK_b85851a691b756f9797398470ea"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_attribute_score" DROP CONSTRAINT "FK_2a3f1f6203dbee73b8a1c3fb03b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_achievements" DROP CONSTRAINT "FK_a22549c30758068e887fa1d43c3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_achievements" DROP CONSTRAINT "FK_f2920f54fc3deb17bca1ee25425"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_international_caps" DROP CONSTRAINT "FK_3abe70d041bd825d557b52b8755"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_international_caps" DROP CONSTRAINT "FK_2d530418701080db455bc45a3af"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_international_caps" DROP CONSTRAINT "FK_17dd89aca948fb61a27a2d700da"`,
    );
    await queryRunner.query(`DROP TABLE "academies"`);
    await queryRunner.query(`DROP TABLE "squad_call_ups"`);
    await queryRunner.query(`DROP TABLE "squad_call_up_players"`);
    await queryRunner.query(`DROP TABLE "referee_performance_ratings"`);
    await queryRunner.query(`DROP TABLE "referees"`);
    await queryRunner.query(`DROP TABLE "featured_teams"`);
    await queryRunner.query(`DROP TABLE "coach_attribute_score"`);
    await queryRunner.query(`DROP TABLE "coach_tactical_attribute"`);
    await queryRunner.query(`DROP TABLE "coach"`);
    await queryRunner.query(`DROP TABLE "coach_history"`);
    await queryRunner.query(`DROP TABLE "teams"`);
    await queryRunner.query(`DROP TYPE "public"."teams_team_gender_enum"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_player_team_shirt_number"`);
    await queryRunner.query(`DROP TABLE "player"`);
    await queryRunner.query(`DROP TYPE "public"."player_data_tier_enum"`);
    await queryRunner.query(`DROP TYPE "public"."player_preferred_foot_enum"`);
    await queryRunner.query(`DROP TYPE "public"."player_position_enum"`);
    await queryRunner.query(`DROP TABLE "player_attribute_score"`);
    await queryRunner.query(`DROP TABLE "player_attribute"`);
    await queryRunner.query(`DROP TYPE "public"."player_attribute_category_enum"`);
    await queryRunner.query(`DROP TABLE "player_achievements"`);
    await queryRunner.query(`DROP TABLE "player_international_caps"`);
  }
}
