import { DataSource } from 'typeorm';
import 'dotenv/config';

export default new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT) || 5432,
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.AUTH_POSTGRES_DB || process.env.POSTGRES_DB || 'fas_auth',
  entities: ['src/infrastructure/persistence/**/*.orm-entity.ts'],
  migrations: ['src/infrastructure/persistence/migrations/*.ts'],
});
