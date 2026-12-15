import { DataSource } from 'typeorm';
import 'dotenv/config';
import { AuditOutboxOrmEntity } from '@fas/shared';
import { Entities } from './postgres/entities';

export default new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT) || 5432,
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.POSTGRES_DB || 'fas_teams',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: [...Entities, AuditOutboxOrmEntity],
  migrations: ['src/infrastructure/persistence/migrations/*.ts'],
});
