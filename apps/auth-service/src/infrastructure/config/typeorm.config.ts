import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config as dotenvConfig } from 'dotenv';

dotenvConfig({ path: '.env' });

const postgresConfig = {
  type: 'postgres' as const,
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT ?? '5432', 10),
  username: process.env.POSTGRES_USER || 'fas',
  password: process.env.POSTGRES_PASSWORD || 'fas',
  database: process.env.POSTGRES_DB || 'fas_auth',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
};

export const typeOrmAsyncConfig: TypeOrmModuleAsyncOptions = {
  inject: [ConfigService],
  useFactory: () => ({
    ...postgresConfig,
    autoLoadEntities: true,
    synchronize: process.env.NODE_ENV !== 'production',
    migrationsRun: process.env.NODE_ENV === 'production',
    migrations: ['dist/infrastructure/persistence/migrations/*.js'],
  }),
};

export const connectionSource = new DataSource({
  ...postgresConfig,
  entities: ['src/infrastructure/persistence/postgres/entities/*.ts'],
  migrations: ['src/infrastructure/persistence/migrations/*.ts'],
} as DataSourceOptions);
