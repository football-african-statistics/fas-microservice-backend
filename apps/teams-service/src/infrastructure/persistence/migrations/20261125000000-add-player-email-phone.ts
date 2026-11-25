import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Contact fields extracted from PLAYER_CV documents.
 *
 * In development TypeORM `synchronize` applies the columns automatically.
 * This migration is the explicit version for environments where synchronize is
 * OFF (production: NODE_ENV !== 'development'). It is idempotent thanks to
 * IF NOT EXISTS, so it is safe to run on a development database too.
 */
export class AddPlayerEmailPhone20261125000000 implements MigrationInterface {
  name = 'AddPlayerEmailPhone20261125000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "player" ADD COLUMN IF NOT EXISTS "email" character varying(150)`,
    );
    await queryRunner.query(
      `ALTER TABLE "player" ADD COLUMN IF NOT EXISTS "phone" character varying(20)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "player" DROP COLUMN IF EXISTS "phone"`);
    await queryRunner.query(`ALTER TABLE "player" DROP COLUMN IF EXISTS "email"`);
  }
}
