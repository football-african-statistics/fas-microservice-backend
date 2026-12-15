import { DataSource } from 'typeorm';
import 'dotenv/config';
import { AuditOutboxOrmEntity } from '@fas/shared';

export default new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT) || 5432,
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.DATA_INGESTION_POSTGRES_DB || 'fas_ingestion',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: [
    AuditOutboxOrmEntity,
    'src/infrastructure/persistence/postgres/entities/*.orm-entity.ts',
  ],
  migrations: ['src/infrastructure/persistence/migrations/*.ts'],
  migrationsTransactionMode: 'none',
});
