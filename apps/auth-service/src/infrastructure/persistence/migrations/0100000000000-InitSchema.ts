import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "cognito_sub" character varying(128) NOT NULL, "email" character varying(150) NOT NULL, "first_name" character varying(75), "last_name" character varying(75), "phone_number" character varying(20), "city" character varying(50), "country" character varying(2), "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_1ac76d6d17ea198c621bdc4e292" UNIQUE ("cognito_sub"), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_scopes" ("user_scope_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "scope_type" character varying(20) NOT NULL, "country_code" character varying(2), "competition_id" uuid, "assigned_by" character varying(128) NOT NULL, "assigned_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "chk_user_scope_target" CHECK ((scope_type = 'COUNTRY' AND country_code IS NOT NULL AND competition_id IS NULL) OR (scope_type = 'LEAGUE' AND competition_id IS NOT NULL AND country_code IS NULL)), CONSTRAINT "PK_7eb6533f206ad251161123b4824" PRIMARY KEY ("user_scope_id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_user_scope_league" ON "user_scopes" ("user_id", "competition_id") WHERE scope_type = 'LEAGUE'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_user_scope_country" ON "user_scopes" ("user_id", "country_code") WHERE scope_type = 'COUNTRY'`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_scopes_competition" ON "user_scopes" ("competition_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_scopes_country" ON "user_scopes" ("country_code") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_user_scopes_user" ON "user_scopes" ("user_id") `);
    await queryRunner.query(
      `CREATE TABLE "permissions" ("permission_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(60) NOT NULL, "module" character varying(50) NOT NULL, "description" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_8dad765629e83229da6feda1c1d" UNIQUE ("code"), CONSTRAINT "PK_1717db2235a5b169822e7f753b1" PRIMARY KEY ("permission_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "roles" ("role_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(50) NOT NULL, "name" character varying(100) NOT NULL, "description" text, "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_f6d54f95c31b73fb1bdd8e91d0c" UNIQUE ("code"), CONSTRAINT "PK_09f4c8130b54f35925588a37b6a" PRIMARY KEY ("role_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_roles" ("user_role_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "role_id" uuid NOT NULL, "assigned_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "uq_user_role_composite" UNIQUE ("user_id", "role_id"), CONSTRAINT "PK_bf176da8ac1b528d4fe7ee438e3" PRIMARY KEY ("user_role_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "audit_logs" ("audit_log_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "event_id" uuid, "actor_sub" character varying(128) NOT NULL, "actor_email" character varying(255), "actor_role" character varying(50) NOT NULL, "action" character varying(120) NOT NULL, "service_name" character varying(80) NOT NULL, "entity_type" character varying(80), "entity_id" character varying(120), "country_code" character varying(2), "competition_id" uuid, "payload_json" jsonb, "outcome" character varying(20) NOT NULL DEFAULT 'SUCCESS', "error_message" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a3d19b5d77683e3c133f298d751" UNIQUE ("event_id"), CONSTRAINT "PK_98853f51b1a6eee426b6331d64b" PRIMARY KEY ("audit_log_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_competition_created" ON "audit_logs" ("competition_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_country_created" ON "audit_logs" ("country_code", "created_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_action_created" ON "audit_logs" ("action", "created_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_actor_created" ON "audit_logs" ("actor_sub", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "role_permissions" ("role_id" uuid NOT NULL, "permission_id" uuid NOT NULL, CONSTRAINT "PK_25d24010f53bb80b78e412c9656" PRIMARY KEY ("role_id", "permission_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_178199805b901ccd220ab7740e" ON "role_permissions" ("role_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_17022daf3f885f7d35423e9971" ON "role_permissions" ("permission_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "user_scopes" ADD CONSTRAINT "FK_e23369bd4a15d31af02810a2690" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" ADD CONSTRAINT "FK_87b8888186ca9769c960e926870" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" ADD CONSTRAINT "FK_b23c65e50a758245a33ee35fda1" FOREIGN KEY ("role_id") REFERENCES "roles"("role_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_178199805b901ccd220ab7740ec" FOREIGN KEY ("role_id") REFERENCES "roles"("role_id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_17022daf3f885f7d35423e9971e" FOREIGN KEY ("permission_id") REFERENCES "permissions"("permission_id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_17022daf3f885f7d35423e9971e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_178199805b901ccd220ab7740ec"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" DROP CONSTRAINT "FK_b23c65e50a758245a33ee35fda1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles" DROP CONSTRAINT "FK_87b8888186ca9769c960e926870"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_scopes" DROP CONSTRAINT "FK_e23369bd4a15d31af02810a2690"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_17022daf3f885f7d35423e9971"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_178199805b901ccd220ab7740e"`);
    await queryRunner.query(`DROP TABLE "role_permissions"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_actor_created"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_action_created"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_country_created"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_competition_created"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`DROP TABLE "user_roles"`);
    await queryRunner.query(`DROP TABLE "roles"`);
    await queryRunner.query(`DROP TABLE "permissions"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_scopes_user"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_scopes_country"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_scopes_competition"`);
    await queryRunner.query(`DROP INDEX "public"."uq_user_scope_country"`);
    await queryRunner.query(`DROP INDEX "public"."uq_user_scope_league"`);
    await queryRunner.query(`DROP TABLE "user_scopes"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
