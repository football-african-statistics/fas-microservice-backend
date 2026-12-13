import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Idempotent auth baseline. Production databases may predate the migration
 * setup (they were created with synchronize), so every statement uses
 * IF NOT EXISTS and the FP-69 grants are applied afterwards.
 */
export class Fp69AuthBaseline20261211000000 implements MigrationInterface {
  name = 'Fp69AuthBaseline20261211000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        cognito_sub varchar(128) NOT NULL UNIQUE,
        email varchar(150) NOT NULL UNIQUE,
        first_name varchar(75),
        last_name varchar(75),
        phone_number varchar(20),
        city varchar(50),
        country varchar(2),
        is_active boolean NOT NULL DEFAULT true,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS permissions (
        permission_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(60) NOT NULL UNIQUE,
        module varchar(50) NOT NULL,
        description text,
        "createdAt" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS roles (
        role_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(50) NOT NULL UNIQUE,
        name varchar(100) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS user_roles (
        user_role_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_id uuid NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
        assigned_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_user_role_composite UNIQUE (user_id, role_id)
      );

      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id uuid NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
        permission_id uuid NOT NULL REFERENCES permissions(permission_id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (role_id, permission_id)
      );

      CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id);

      INSERT INTO roles (role_id, code, name, description, is_active, "createdAt", "updatedAt")
      VALUES
        (gen_random_uuid(), 'SUPER_ADMIN', 'Super Administrator', 'Full platform access', true, now(), now()),
        (gen_random_uuid(), 'CLUB_ADMIN', 'Club Administrator', 'Manage own club players and squads', true, now(), now()),
        (gen_random_uuid(), 'REFEREE', 'Referee / Match Commissioner', 'Live match operations and sheet upload', true, now(), now()),
        (gen_random_uuid(), 'COACH', 'Coach / Staff', 'View own team stats and standings', true, now(), now()),
        (gen_random_uuid(), 'PREMIUM', 'Premium Subscriber', 'Full read access to stats and contacts', true, now(), now()),
        (gen_random_uuid(), 'PUBLIC', 'Public User', 'Basic read-only access', true, now(), now())
      ON CONFLICT (code) DO NOTHING;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS role_permissions;
      DROP TABLE IF EXISTS user_roles;
      DROP TABLE IF EXISTS roles;
      DROP TABLE IF EXISTS permissions;
      DROP TABLE IF EXISTS users;
    `);
  }
}
