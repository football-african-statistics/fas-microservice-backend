import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';
import { Entities } from '../persistence/postgres/entities';

dotenvConfig({ path: '.env' });

const postgresConfig = {
  type: 'postgres' as const,
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.POSTGRES_DB || 'fas_teams',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
};

export const typeOrmAsyncConfig: TypeOrmModuleAsyncOptions = {
  inject: [ConfigService],
  useFactory: () => ({
    ...postgresConfig,
    autoLoadEntities: true,
    synchronize: process.env.NODE_ENV === 'development',
    // Production never relies on synchronize: explicit migrations create the
    // schema (including the academies table).
    migrationsRun: process.env.NODE_ENV === 'production',
    migrations: [join(__dirname, '..', 'persistence', 'migrations', '*.{ts,js}')],
  }),
};

export const connectionSource = new DataSource({
  ...postgresConfig,
  // Use the same explicit registry as the running service. Globbing the
  // directory would also load Jest specs during CLI/seed executions.
  entities: Entities,
  migrations: ['src/infrastructure/persistence/migrations/*.ts'],
} as DataSourceOptions);
