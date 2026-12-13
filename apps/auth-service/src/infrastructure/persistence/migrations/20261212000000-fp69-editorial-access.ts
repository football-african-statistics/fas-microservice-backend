import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * FP-69: editorial roles, country/league scopes and append-only audit log.
 * Idempotent so it can run against environments that already used
 * synchronize in development.
 */
export class Fp69EditorialAccess20261212000000 implements MigrationInterface {
  name = 'Fp69EditorialAccess20261212000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
      -- Align legacy USERS columns with the SAD/FP-69 access model without
      -- dropping data. Existing installations used phone/cognitoSub names.
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'users' AND column_name = 'cognitoSub'
        ) AND NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'users' AND column_name = 'cognito_sub'
        ) THEN
          ALTER TABLE users RENAME COLUMN "cognitoSub" TO cognito_sub;
        END IF;
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'users' AND column_name = 'phone'
        ) AND NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'users' AND column_name = 'phone_number'
        ) THEN
          ALTER TABLE users RENAME COLUMN phone TO phone_number;
        END IF;
      END $$;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS cognito_sub varchar(128);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_number varchar(20);
      ALTER TABLE users ALTER COLUMN first_name DROP NOT NULL;
      ALTER TABLE users ALTER COLUMN last_name DROP NOT NULL;
      ALTER TABLE users ALTER COLUMN cognito_sub TYPE varchar(128);
      ALTER TABLE users ALTER COLUMN email TYPE varchar(150);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_users_cognito_sub ON users(cognito_sub);
      ALTER TABLE role_permissions ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

      CREATE TABLE IF NOT EXISTS user_scopes (
        user_scope_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        scope_type varchar(20) NOT NULL,
        country_code varchar(2),
        competition_id uuid,
        assigned_by varchar(128) NOT NULL,
        assigned_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_user_scope_target CHECK (
          (scope_type = 'COUNTRY' AND country_code IS NOT NULL AND competition_id IS NULL)
          OR
          (scope_type = 'LEAGUE' AND competition_id IS NOT NULL AND country_code IS NULL)
        )
      );
      CREATE INDEX IF NOT EXISTS idx_user_scopes_user ON user_scopes(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_scopes_country ON user_scopes(country_code);
      CREATE INDEX IF NOT EXISTS idx_user_scopes_competition ON user_scopes(competition_id);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_user_scope_country
        ON user_scopes(user_id, country_code) WHERE scope_type = 'COUNTRY';
      CREATE UNIQUE INDEX IF NOT EXISTS uq_user_scope_league
        ON user_scopes(user_id, competition_id) WHERE scope_type = 'LEAGUE';

      CREATE TABLE IF NOT EXISTS audit_logs (
        audit_log_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id uuid,
        actor_sub varchar(128) NOT NULL,
        actor_email varchar(255),
        actor_role varchar(50) NOT NULL,
        action varchar(120) NOT NULL,
        service_name varchar(80) NOT NULL,
        entity_type varchar(80),
        entity_id varchar(120),
        country_code varchar(2),
        competition_id uuid,
        payload_json jsonb,
        outcome varchar(20) NOT NULL DEFAULT 'SUCCESS',
        error_message text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created ON audit_logs(actor_sub, created_at);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created ON audit_logs(action, created_at);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_country_created ON audit_logs(country_code, created_at);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_competition_created ON audit_logs(competition_id, created_at);
      ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS event_id uuid;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_audit_logs_event_id ON audit_logs(event_id) WHERE event_id IS NOT NULL;

      INSERT INTO roles (role_id, code, name, description, is_active, "createdAt", "updatedAt")
      VALUES
        (gen_random_uuid(), 'ADMIN', 'Administrator', 'Global administration, excluding infrastructure secrets', true, now(), now()),
        (gen_random_uuid(), 'OPERATOR', 'Editorial Operator', 'Global editorial operation without user administration', true, now(), now()),
        (gen_random_uuid(), 'EDITOR_COUNTRY', 'Country Editor', 'Editorial access to explicitly assigned countries', true, now(), now()),
        (gen_random_uuid(), 'EDITOR_LEAGUE', 'League Editor', 'Editorial access to explicitly assigned competitions', true, now(), now())
      ON CONFLICT (code) DO NOTHING;

      INSERT INTO permissions (permission_id, code, module, description)
      VALUES
        (gen_random_uuid(), 'audit:read', 'audit', 'Read the editorial audit log')
      ON CONFLICT (code) DO NOTHING;
    `);

    // Grant the editorial permissions added to the shared fallback matrix.
    // '*' is represented by SUPER_ADMIN's existing wildcard behaviour.
    const codes = [
      'standings:read',
      'fixtures:read',
      'fixtures:create',
      'fixtures:update',
      'teams:read',
      'teams:create',
      'teams:update',
      'players:read',
      'players:create',
      'players:update',
      'players:contact',
      'coaches:read',
      'coaches:create',
      'coaches:update',
      'referees:read',
      'referees:create',
      'referees:update',
      'stadiums:read',
      'stadiums:create',
      'stadiums:update',
      'transfers:read',
      'transfers:create',
      'transfers:update',
      'competitions:read',
      'competitions:international',
      'matches:read',
      'matches:create',
      'matches:update',
      'academies:read',
      'academies:create',
      'academies:update',
      'agents:read',
      'agents:contact',
      'stats:read',
    ];
    await queryRunner.query(
      `
      INSERT INTO permissions (permission_id, code, module, description)
      SELECT gen_random_uuid(), code, split_part(code, ':', 1), code
      FROM unnest($1::text[]) AS code
      ON CONFLICT (code) DO NOTHING;
      `,
      [codes],
    );
    await queryRunner.query(
      `
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.role_id, p.permission_id
      FROM roles r, permissions p
      WHERE r.code IN ('ADMIN','OPERATOR','EDITOR_COUNTRY','EDITOR_LEAGUE')
        AND p.code = ANY($1::text[])
      ON CONFLICT DO NOTHING;
      `,
      [codes],
    );
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.role_id, p.permission_id
      FROM roles r, permissions p
      WHERE r.code IN ('ADMIN','OPERATOR') AND p.code = 'audit:read'
      ON CONFLICT DO NOTHING;
    `);
    // ADMIN is a global administrator; keep its database matrix aligned with
    // the wildcard semantics enforced by the guards.
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT r.role_id, p.permission_id
      FROM roles r, permissions p
      WHERE r.code = 'ADMIN'
      ON CONFLICT DO NOTHING;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS audit_logs;
      DROP TABLE IF EXISTS user_scopes;
      DELETE FROM role_permissions WHERE role_id IN (SELECT role_id FROM roles WHERE code IN ('ADMIN','OPERATOR','EDITOR_COUNTRY','EDITOR_LEAGUE'));
      DELETE FROM roles WHERE code IN ('ADMIN','OPERATOR','EDITOR_COUNTRY','EDITOR_LEAGUE');
    `);
  }
}
