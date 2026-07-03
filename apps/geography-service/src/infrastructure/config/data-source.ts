import 'dotenv/config';
import { DataSource } from 'typeorm';
import databaseConfig from './database.config';
import { ContinentOrmEntity } from '../persistence/postgres/entities/continent.orm-entity';
import { CountryOrmEntity } from '../persistence/postgres/entities/country.orm-entity';
import { ConfederationOrmEntity } from '../persistence/postgres/entities/confederation.orm-entity';
import { FederationOrmEntity } from '../persistence/postgres/entities/federation.orm-entity';

const db = databaseConfig();

export default new DataSource({
  type: 'postgres',
  host: db.postgres.host,
  port: db.postgres.port,
  username: db.postgres.username,
  password: db.postgres.password,
  database: db.postgres.database,
  entities: [ContinentOrmEntity, CountryOrmEntity, ConfederationOrmEntity, FederationOrmEntity],
  migrations: ['src/infrastructure/persistence/migrations/*.ts'],
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
});
