import * as path from 'path';
import { DataSource } from 'typeorm';

/**
 * Registra como aplicadas las migraciones presentes en el codigo de un servicio
 * en una BD cuyo esquema ya existia por synchronize/importaciones.
 *
 * Uso (desde el directorio del servicio, con el mismo entorno que el CLI):
 *   NODE_PATH="$(pwd)/node_modules/.pnpm/node_modules" \
 *   node -r ts-node/register -r tsconfig-paths/register \
 *     ../../tools/migrations/mark-applied.ts \
 *     src/infrastructure/persistence/data-source.ts
 *
 * No ejecuta DDL: solo inserta las filas que faltan en `migrations`.
 */
async function main() {
  const dataSourcePath = process.argv[2];
  if (!dataSourcePath) {
    throw new Error('Usage: mark-applied.ts <path-to-data-source>');
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const exported = require(path.resolve(process.cwd(), dataSourcePath));
  const dataSource: DataSource = exported.default ?? exported;
  await dataSource.initialize();

  const queryRunner = dataSource.createQueryRunner();
  try {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "migrations" (
        "id" SERIAL NOT NULL,
        "timestamp" bigint NOT NULL,
        "name" character varying NOT NULL,
        CONSTRAINT "PK_8c82d7f526340ab734260ea46be" PRIMARY KEY ("id")
      )
    `);

    let inserted = 0;
    for (const migration of dataSource.migrations) {
      const name = migration.name || migration.constructor.name;
      const timestamp = Number(name.substring(name.length - 13));
      if (!Number.isFinite(timestamp)) {
        throw new Error(`No se puede inferir el timestamp de ${name}`);
      }
      const existing = await queryRunner.query(
        'SELECT 1 FROM "migrations" WHERE "name" = $1',
        [name],
      );
      if (existing.length === 0) {
        await queryRunner.query(
          'INSERT INTO "migrations" ("timestamp", "name") VALUES ($1, $2)',
          [timestamp, name],
        );
        inserted += 1;
      }
    }

    console.log(
      `[${dataSource.options.database}] ${inserted} marcada(s) como aplicada(s) ` +
        `de ${dataSource.migrations.length}`,
    );
  } finally {
    await queryRunner.release();
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
