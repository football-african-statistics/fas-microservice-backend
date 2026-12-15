import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."media_assets_owner_type_enum" AS ENUM('PLAYER', 'TEAM', 'COACH', 'REFEREE', 'NEWS', 'COMPETITION', 'FEDERATION', 'STADIUM', 'ACADEMY', 'AGENT', 'MATCH', 'MATCH_EVENT')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."media_assets_kind_enum" AS ENUM('IMAGE', 'VIDEO', 'DOCUMENT', 'OTHER')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."media_assets_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."media_assets_transcode_status_enum" AS ENUM('NONE', 'UPLOADED', 'TRANSCODING', 'READY', 'FAILED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."media_assets_av_status_enum" AS ENUM('PENDING', 'CLEAN', 'INFECTED', 'ERROR')`,
    );
    await queryRunner.query(
      `CREATE TABLE "media_assets" ("media_asset_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "owner_type" "public"."media_assets_owner_type_enum" NOT NULL, "owner_id" character varying NOT NULL, "s3_key" character varying(500) NOT NULL, "original_filename" character varying(255) NOT NULL, "content_type" character varying(100) NOT NULL, "kind" "public"."media_assets_kind_enum" NOT NULL DEFAULT 'OTHER', "status" "public"."media_assets_status_enum" NOT NULL DEFAULT 'PENDING', "size_bytes" bigint, "caption" character varying(255), "uploaded_by" character varying, "reviewed_by" character varying, "reviewed_at" TIMESTAMP WITH TIME ZONE, "review_notes" text, "transcode_status" "public"."media_assets_transcode_status_enum" NOT NULL DEFAULT 'NONE', "playback_key" character varying(500), "playback_prefix" character varying(500), "transcode_job_id" character varying, "av_status" "public"."media_assets_av_status_enum" NOT NULL DEFAULT 'PENDING', "av_scanned_at" TIMESTAMP WITH TIME ZONE, "av_signature" character varying(255), "duration_seconds" integer, "width" integer, "height" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f13741f0971e1014f5289e11fff" PRIMARY KEY ("media_asset_id")); COMMENT ON COLUMN "media_assets"."owner_id" IS 'ID opaco de la entidad dueña (sin FK: vive en otro servicio)'; COMMENT ON COLUMN "media_assets"."s3_key" IS 'Clave S3 del objeto (bucket privado)'; COMMENT ON COLUMN "media_assets"."caption" IS 'Texto alternativo / descripción'; COMMENT ON COLUMN "media_assets"."uploaded_by" IS 'ID del usuario que subió (Cognito sub, sin FK: vive en auth-service)'; COMMENT ON COLUMN "media_assets"."reviewed_by" IS 'ID del moderador (Cognito sub, sin FK: vive en auth-service) (FP-64)'; COMMENT ON COLUMN "media_assets"."playback_key" IS 'Clave S3 del manifest HLS (.m3u8) una vez transcodificado'; COMMENT ON COLUMN "media_assets"."playback_prefix" IS 'Prefijo S3/CDN que agrupa el manifest y todos los segmentos (para firmar por prefijo)'; COMMENT ON COLUMN "media_assets"."transcode_job_id" IS 'ID del job de AWS MediaConvert'; COMMENT ON COLUMN "media_assets"."av_signature" IS 'Firma detectada por ClamAV cuando avStatus=INFECTED'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_998818ce6db9ca95757b9da9ed" ON "media_assets" ("owner_type", "owner_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ingestion_documents_document_type_enum" AS ENUM('PLAYER_CV', 'SQUAD_LIST', 'MATCH_SHEET', 'TRANSFER_DOC', 'COACH_PROFILE', 'REFEREE_PROFILE', 'REFEREE_APPOINTMENT', 'REFEREE_LIST', 'REFEREE_EVALUATION', 'ACADEMY', 'UNCLASSIFIED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ingestion_documents_status_enum" AS ENUM('UPLOADED', 'PROCESSING', 'EXTRACTED', 'LLM_PROCESSING', 'REVIEW', 'APPROVED', 'REJECTED', 'POOR_QUALITY', 'FAILED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ingestion_documents_av_status_enum" AS ENUM('PENDING', 'CLEAN', 'INFECTED', 'ERROR')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ingestion_documents" ("document_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "document_type" "public"."ingestion_documents_document_type_enum" NOT NULL, "s3_key" character varying(500) NOT NULL, "original_filename" character varying(255) NOT NULL, "content_type" character varying(50) NOT NULL, "status" "public"."ingestion_documents_status_enum" NOT NULL DEFAULT 'UPLOADED', "av_status" "public"."ingestion_documents_av_status_enum" NOT NULL DEFAULT 'PENDING', "skip_av" boolean NOT NULL DEFAULT false, "av_scanned_at" TIMESTAMP WITH TIME ZONE, "av_signature" character varying(255), "uploaded_by" character varying, "ocr_raw_text" text, "extracted_data" jsonb, "extraction_prompt" text, "mineru_task_id" character varying, "review_notes" text, "reviewed_by" character varying, "reviewed_at" TIMESTAMP WITH TIME ZONE, "error_message" text, "target_entity_id" character varying, "target_entity_label" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_646fe87b9ca9c525db992cc3c5a" PRIMARY KEY ("document_id")); COMMENT ON COLUMN "ingestion_documents"."av_signature" IS 'Firma detectada por ClamAV cuando avStatus=INFECTED'; COMMENT ON COLUMN "ingestion_documents"."uploaded_by" IS 'Uploader user id (Cognito sub, no FK: lives in auth-service)'; COMMENT ON COLUMN "ingestion_documents"."ocr_raw_text" IS 'Markdown from MinerU'; COMMENT ON COLUMN "ingestion_documents"."extracted_data" IS 'Structured JSON from LLM'; COMMENT ON COLUMN "ingestion_documents"."reviewed_by" IS 'Reviewer user id (Cognito sub, no FK: lives in auth-service)'; COMMENT ON COLUMN "ingestion_documents"."target_entity_id" IS 'ID of created entity after approval'; COMMENT ON COLUMN "ingestion_documents"."target_entity_label" IS 'Human-readable label of the linked entity (player/match/referee name)'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "ingestion_documents"`);
    await queryRunner.query(`DROP TYPE "public"."ingestion_documents_av_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."ingestion_documents_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."ingestion_documents_document_type_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_998818ce6db9ca95757b9da9ed"`);
    await queryRunner.query(`DROP TABLE "media_assets"`);
    await queryRunner.query(`DROP TYPE "public"."media_assets_av_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."media_assets_transcode_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."media_assets_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."media_assets_kind_enum"`);
    await queryRunner.query(`DROP TYPE "public"."media_assets_owner_type_enum"`);
  }
}
