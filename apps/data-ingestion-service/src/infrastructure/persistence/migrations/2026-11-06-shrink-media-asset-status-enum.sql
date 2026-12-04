-- Migration: shrink media_assets_status_enum to moderation-only values.
--
-- Context: MediaAssetStatus used to carry CLEAN/INFECTED, which duplicated the
-- separate AvStatus (av_status column) that the antivirus pipeline writes.
-- MediaAssetStatus is now single-responsibility (human moderation lifecycle):
-- {PENDING, APPROVED, REJECTED}. The antivirus verdict lives in av_status and
-- transcoding in transcode_status; those dimensions are orthogonal.
--
-- In development the schema is applied by TypeORM `synchronize`, which reconciles
-- the enum automatically. This script is the explicit, idempotent-friendly
-- version for environments where synchronize is OFF (e.g. production:
-- NODE_ENV !== 'development'). Postgres cannot DROP a value from an enum, so the
-- type is rebuilt. Safe to run when the table has no CLEAN/INFECTED rows.
--
-- Pre-check (abort if any row still uses a removed value):
--   SELECT count(*) FROM media_assets WHERE status IN ('CLEAN','INFECTED');
--   -- must be 0; otherwise decide a remap before running this.

BEGIN;

ALTER TABLE media_assets ALTER COLUMN status DROP DEFAULT;

ALTER TYPE media_assets_status_enum RENAME TO media_assets_status_enum_old;

CREATE TYPE media_assets_status_enum AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE media_assets
  ALTER COLUMN status TYPE media_assets_status_enum
  USING status::text::media_assets_status_enum;

ALTER TABLE media_assets ALTER COLUMN status SET DEFAULT 'PENDING'::media_assets_status_enum;

DROP TYPE media_assets_status_enum_old;

COMMIT;
